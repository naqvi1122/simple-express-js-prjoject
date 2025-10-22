import "dotenv/config";
import express from "express";
import { Agent, run, tool } from "@openai/agents";
import OpenAI from "openai";

const app = express();
const PORT = 5000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const client = new OpenAI({});
let conversationId = null;

async function initConversation() {
  const convo = await client.conversations.create();
  conversationId = convo.id;
  console.log("✅ Conversation created:", conversationId);
}

// --- Example backend logic ---
async function sendEmail({ email }) {
  console.log("email; function call", email);
  return `Email sent to ${email}`;
}

async function createOrder({ orderDetails }) {
  console.log("orderDetails; function call", orderDetails);
  return `Order created for ${orderDetails.userName}`;
}

async function cancelOrder({ orderId }) {
  console.log("orderId; function call", orderId);
  return `Order ${orderId} canceled`;
}

// --- Create tools ONCE, outside request handler ---
const tools = [
  tool({
    name: "sendEmail",
    description:
      "Send an email to a user. Requires the user's email address before calling.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        email: {
          type: "string",
          description: "The recipient's email address.",
        },
      },
      required: ["email"],
    },
    execute: sendEmail,
  }),
  tool({
    name: "createOrder",
    description:
      "Create a new order. Requires order details including email, userName, phoneNumber, and productName.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        orderDetails: {
          type: "object",
          additionalProperties: false,
          properties: {
            email: { type: "string" },
            userName: { type: "string" },
            phoneNumber: { type: "string" },
            productName: { type: "string" },
          },
          required: ["email", "userName", "phoneNumber", "productName"],
        },
      },
      required: ["orderDetails"],
    },
    execute: createOrder,
  }),
  tool({
    name: "cancelOrder",
    description:
      "Cancel an existing order. Requires the orderId before calling.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        orderId: {
          type: "string",
          description: "The ID of the order to cancel.",
        },
      },
      required: ["orderId"],
    },
    execute: cancelOrder,
  }),
];

// --- Create Agent ONCE ---
const agent = new Agent({
  name: "Order Assistant",
  instructions: `
You are an intelligent order assistant.
You help users create, cancel orders, and send emails. other then these 3 request said that i can only help you with these 3 requests at this time
also when create the order send email to that user by calling email tool
Rules:
1. Before calling a tool, ensure all required fields are collected.
2. If any field is missing, ask the user for it naturally.
3. Confirm before performing the action.
4. When all fields are available, call the correct tool.

Examples:
- If user says "Cancel my order", ask for the order ID.
- If user says "I want to create an order", ask for email, userName, phoneNumber, and productName.
- If user says "Send an email", ask for the recipient's email.
`,
  tools: tools,
});

//for streaming http://openai.github.io/openai-agents-js/guides/streaming/

// const result = await run(agent, message, { conversationId, stream: true });
// result
//   .toTextStream({
//     compatibleWithNodeStreams: true,
//   })
//   .pipe(process.stdout);

// --- Express route ---
app.post("/chat", async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: "Message is required" });

  try {
    const result = await run(agent, message, { conversationId });

    res.json({ output: result.finalOutput });
  } catch (error) {
    console.error("Agent error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// --- Start Server ---
app.listen(PORT, async () => {
  await initConversation();
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
