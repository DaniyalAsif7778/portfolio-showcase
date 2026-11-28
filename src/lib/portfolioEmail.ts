import emailjs from "@emailjs/browser";

const EMAILJS_SERVICE_ID = "service_4pjt1o8";
const EMAILJS_TEMPLATE_ID = "template_j070jzr";
const EMAILJS_PUBLIC_KEY = "d7-qXzSLUnT7xVTbY";

export const sendPortfolioEmail = (templateParams: Record<string, string>) =>
  emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams, EMAILJS_PUBLIC_KEY);
