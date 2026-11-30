const crypto = require("crypto-js");

const IKHOKHA_APP_ID = process.env.IKHOKHA_APP_ID;
const IKHOKHA_APP_SECRET = process.env.IKHOKHA_APP_SECRET;
const IKHOKHA_ENDPOINT = "https://api.ikhokha.com/public-api/v1/api/payment";

function createPayloadToSign(urlPath, body = "") {
  const parsedUrl = new URL(urlPath);
  const basePath = parsedUrl.pathname;
  const payload = basePath + body;
  return payload.replace(/[\\"']/g, "\\$&").replace(/\u0000/g, "\\0");
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { orderId, amountInCents, description, urls } = req.body;

    const requestPayload = {
      entityID: String(orderId),
      externalEntityID: String(orderId),
      amount: amountInCents,
      currency: "ZAR",
      requesterUrl: urls?.requesterUrl || "https://thebuttersmithdeli.co.za",
      description: description || `Order #${orderId} - The Butter Smith Deli`,
      paymentReference: String(orderId),
      mode: "live",
      externalTransactionID: String(orderId),
      urls: {
        callbackUrl: urls?.callbackUrl || "https://thebuttersmithdeli.co.za/api/ikhokha-webhook",
        successPageUrl: urls?.successPageUrl || "https://thebuttersmithdeli.co.za/#account",
        failurePageUrl: urls?.failurePageUrl || "https://thebuttersmithdeli.co.za/#store",
        cancelUrl: urls?.cancelUrl || "https://thebuttersmithdeli.co.za/#store"
      }
    };

    const stringifiedBody = JSON.stringify(requestPayload);
    const payloadToSign = createPayloadToSign(IKHOKHA_ENDPOINT, stringifiedBody);

    const signature = crypto
      .HmacSHA256(payloadToSign, IKHOKHA_APP_SECRET.trim())
      .toString(crypto.enc.Hex);

    const response = await fetch(IKHOKHA_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "IK-APPID": IKHOKHA_APP_ID.trim(),
        "IK-SIGN": signature
      },
      body: stringifiedBody
    });

    const data = await response.json();
    return res.status(200).json(data);

  } catch (error) {
    console.error("iKhokha Error:", error);
    return res.status(500).json({ error: "Failed to generate payment link" });
  }
};
