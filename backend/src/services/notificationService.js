const nodemailer = require('nodemailer');
const env = require('../config/env');
const repo = require('../db/repository');

let mailTransporter = null;

function getMailTransporter() {
  if (mailTransporter) return mailTransporter;
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    return null;
  }
  mailTransporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
  return mailTransporter;
}

/**
 * Dispatches instant IT staff notifications via:
 * 1. In-App Notification feed (persisted in Firestore)
 * 2. Webhook (Discord / Slack / Teams / generic JSON) if WEBHOOK_URL is configured
 * 3. Email (Nodemailer SMTP) if SMTP_* and NOTIFY_EMAIL_TO are configured
 */
async function dispatchNewTicketAlert(ticket) {
  const typeTag = ticket.formType === 'Concern' ? 'CONCERN' : 'REPORT';
  const summaryMessage = `[${typeTag} | ${ticket.workstationId} | ${ticket.labRoom}] ${ticket.category}: ${
    ticket.description || 'No additional notes provided'
  }`;

  const channels = ['in-app'];
  const deliveryStatus = { inApp: 'sent' };

  // 1. Webhook dispatch (non-blocking failure)
  if (env.webhookUrl) {
    channels.push('webhook');
    try {
      const payload = {
        content: `🚨 **New Lab Issue Reported**\n• **Workstation:** ${ticket.workstationId} (${ticket.labRoom})\n• **Category:** ${ticket.category}\n• **Details:** ${ticket.description || 'N/A'}\n• **Ticket ID:** ${ticket.id}`,
        text: `New Lab Issue Reported: ${summaryMessage} (Ticket ${ticket.id})`,
        ticket,
      };
      const response = await fetch(env.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      deliveryStatus.webhook = response.ok ? 'sent' : `failed (${response.status})`;
    } catch (err) {
      deliveryStatus.webhook = `failed (${err.message})`;
      console.warn('[Notify] Webhook delivery failed:', err.message);
    }
  }

  // 2. Email dispatch (non-blocking failure)
  const transporter = getMailTransporter();
  if (transporter && env.smtp.to) {
    channels.push('email');
    try {
      await transporter.sendMail({
        from: env.smtp.from,
        to: env.smtp.to,
        subject: `[Lab Issue] ${ticket.workstationId} - ${ticket.category}`,
        text: `A new computer lab issue has been reported.\n\nTicket ID: ${ticket.id}\nWorkstation: ${ticket.workstationId}\nLab Room: ${ticket.labRoom}\nCategory: ${ticket.category}\nDetails: ${ticket.description || 'None'}\nReporter: ${ticket.reporterName}\nReported At: ${ticket.createdAt}\n`,
      });
      deliveryStatus.email = 'sent';
    } catch (err) {
      deliveryStatus.email = `failed (${err.message})`;
      console.warn('[Notify] Email delivery failed:', err.message);
    }
  }

  // 3. Always store in Firestore notifications collection for live dashboard alerts
  const savedNotification = await repo.createNotification({
    ticketId: ticket.id,
    workstationId: ticket.workstationId,
    labRoom: ticket.labRoom,
    formType: ticket.formType || 'Report',
    category: ticket.category,
    message: summaryMessage,
    channels,
    deliveryStatus,
  });

  return savedNotification;
}

module.exports = {
  dispatchNewTicketAlert,
};
