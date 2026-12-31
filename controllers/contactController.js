const Contact = require("../models/Contact");

const submitContactMessage = async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;

    if (!name || !email || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all fields.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (message.length > 3000) {
      return res.status(400).json({
        success: false,
        message: "Message must be 3000 characters or fewer.",
      });
    }

    const contact = await Contact.create({
      name,
      email,
      subject,
      message,
    });

    res.status(201).json({
      success: true,
      message: "Your message has been submitted successfully.",
      contactId: contact._id,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to submit your message.",
    });
  }
};

module.exports = { submitContactMessage };