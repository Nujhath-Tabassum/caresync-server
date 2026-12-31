
const { GoogleGenAI } = require("@google/genai");

const getAIResponse = async (req, res) => {
  try {
    console.log("AI CHAT REQUEST RECEIVED");

    const { message } = req.body;

    // Validate input
    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter your health-related question.",
      });
    }

    if (message.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Your message must be under 2000 characters.",
      });
    }

    // Check API configuration
    if (!process.env.GEMINI_API_KEY) {
      console.error("Gemini API key is missing.");

      return res.status(503).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    console.log("Gemini API configuration found.");

    // Initialize Gemini
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    console.log("Sending request to Gemini...");

    // Generate response
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: message.trim(),
      config: {
        systemInstruction: `
          You are CareSync's healthcare information assistant.

          Your responsibilities:
          1. Provide general and understandable health information.
          2. Never diagnose medical conditions.
          3. Never prescribe medication or recommend dosages.
          4. Suggest relevant medical departments when appropriate.
          5. Encourage professional medical consultation.
          6. Never claim certainty about a health condition.
          7. Never request identifying or private information.
          8. For potentially urgent symptoms, recommend immediate
             professional medical assessment or local emergency services.
          9. Never replace a qualified healthcare professional.
          10. Keep responses clear, supportive, and concise.
          11. Do not recommend changing prescribed treatment.
          12. Do not provide dangerous medical instructions.

          Always explain that responses are general information,
          not a medical diagnosis.
        `,
        maxOutputTokens: 800,
        temperature: 0.4,
      },
    });

    console.log("Gemini response received.");

    const reply = response.text;

    if (!reply || !reply.trim()) {
      console.error("Gemini returned an empty response.");

      return res.status(502).json({
        success: false,
        message: "The AI assistant could not generate a response.",
      });
    }

    return res.status(200).json({
      success: true,
      reply,
    });

  } catch (error) {
    console.error("AI Assistant Error:", {
      message: error.message,
      status: error.status,
      code: error.code,
    });

    return res.status(500).json({
      success: false,
      message: "Unable to generate a response. Please try again later.",
    });
  }
};

module.exports = { getAIResponse };
