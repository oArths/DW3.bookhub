const { Resend } = require("resend");

let resend;

function getResend() {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY não configurada.");
  }
  resend ??= new Resend(process.env.RESEND_API_KEY);
  return resend;
}

module.exports = { getResend };