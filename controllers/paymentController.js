const Stripe = require("stripe");
const mongoose = require("mongoose");

const Appointment = require("../models/Appointment");
const Payment = require("../models/Payment");

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// CREATE STRIPE CHECKOUT SESSION
exports.createCheckoutSession = async (req, res) => {
  try {
    const { appointmentId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const appointment = await Appointment.findOne({
      _id: appointmentId,
      patient: req.user._id,
    }).populate("doctor", "name");

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    // Allow confirmed and in-progress appointments
    if (!["Confirmed", "In-Progress"].includes(appointment.status)) {
      return res.status(400).json({
        success: false,
        message: "Your appointment must be confirmed before payment.",
      });
    }

    if (appointment.paymentStatus === "Paid") {
      return res.status(400).json({
        success: false,
        message: "This appointment has already been paid.",
      });
    }

    const amount = Math.round(appointment.consultationFee * 100);

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid consultation fee.",
      });
    }

    let payment = await Payment.findOne({
      appointment: appointment._id,
    });

    if (payment?.status === "Paid") {
      return res.status(400).json({
        success: false,
        message: "This appointment has already been paid.",
      });
    }

    if (!payment) {
      const bookingReference = `CS-${Date.now()}-${appointment._id
        .toString()
        .slice(-6)
        .toUpperCase()}`;

      payment = await Payment.create({
        appointment: appointment._id,
        patient: req.user._id,
        doctor: appointment.doctor._id,
        bookingReference,
        amount: appointment.consultationFee,
        currency: "bdt",
      });
    }

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      mode: "payment",

     

      line_items: [
        {
          price_data: {
            currency: "bdt",
            product_data: {
              name: `CareSync Appointment with ${appointment.doctor.name}`,
              description: `Booking Reference: ${payment.bookingReference}`,
            },
            unit_amount: amount,
          },
          quantity: 1,
        },
      ],

      metadata: {
        paymentId: payment._id.toString(),
        appointmentId: appointment._id.toString(),
      },

      success_url: `${process.env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,

      cancel_url: `${process.env.CLIENT_URL}/payment/cancel?appointmentId=${appointment._id}`,
    });

    payment.stripeCheckoutSessionId = session.id;
    await payment.save();

    return res.status(200).json({
      success: true,
      message: "Checkout session created.",
      checkoutUrl: session.url,
    });
  } catch (error) {
    console.error("Create checkout session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create payment session.",
    });
  }
};

// HANDLE STRIPE WEBHOOK
exports.handleStripeWebhook = async (req, res) => {
  let event;

  try {
    const signature = req.headers["stripe-signature"];

    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error(
      "Webhook signature verification failed:",
      error.message
    );

    return res.status(400).send("Invalid webhook signature.");
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;

      if (session.payment_status !== "paid") {
        return res.status(200).json({ received: true });
      }

      const payment = await Payment.findOne({
        _id: session.metadata.paymentId,
        stripeCheckoutSessionId: session.id,
      });

      if (!payment) {
        return res.status(404).json({
          success: false,
          message: "Payment record not found.",
        });
      }

      // Verify payment amount and currency
      const expectedAmount = Math.round(payment.amount * 100);

      if (
        session.amount_total !== expectedAmount ||
        session.currency !== payment.currency ||
        session.mode !== "payment"
      ) {
        console.error("Payment verification mismatch:", session.id);

        return res.status(400).json({
          success: false,
          message: "Payment verification failed.",
        });
      }

      // Verify appointment ownership and update payment status
      const appointment = await Appointment.findOneAndUpdate(
        {
          _id: payment.appointment,
          patient: payment.patient,
          paymentStatus: "Unpaid",
          status: { $in: ["Confirmed", "In-Progress"] },
        },
        {
          $set: {
            paymentStatus: "Paid",
          },
        },
        { new: true }
      );

      if (!appointment) {
        const existingAppointment = await Appointment.findOne({
          _id: payment.appointment,
          patient: payment.patient,
          paymentStatus: "Paid",
        });

        if (!existingAppointment) {
          throw new Error("Appointment payment update failed.");
        }
      }

      // Update payment record
      await Payment.updateOne(
        {
          _id: payment._id,
          status: "Pending",
        },
        {
          $set: {
            status: "Paid",
            stripePaymentIntentId:
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : session.payment_intent?.id || null,
            paidAt: new Date(),
          },
        }
      );
    }

    return res.status(200).json({
      received: true,
    });
  } catch (error) {
    console.error("Webhook processing error:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  }
};

// GET PAYMENT STATUS
exports.getPaymentStatus = async (req, res) => {
  try {
    const { sessionId } = req.params;

    const payment = await Payment.findOne({
      stripeCheckoutSessionId: sessionId,
      patient: req.user._id,
    }).populate(
      "appointment",
      "appointmentDate timeSlot status"
    );

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found.",
      });
    }

    return res.status(200).json({
      success: true,

      payment: {
        bookingReference: payment.bookingReference,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        paidAt: payment.paidAt,
      },

      appointment: payment.appointment,
    });
  } catch (error) {
    console.error("Get payment status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve payment status.",
    });
  }
};