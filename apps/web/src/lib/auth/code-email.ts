import type { CodePurpose } from './options.ts'

const COPY: Record<CodePurpose, { subject: string; lead: string }> = {
  'sign-in': {
    subject: 'Your Kofa Deck sign-in code',
    lead: 'Use this code to sign in to Kofa Deck:',
  },
  'email-verification': {
    subject: 'Confirm your email for Kofa Deck',
    lead: 'Use this code to confirm your email address:',
  },
  'forget-password': {
    subject: 'Reset your Kofa Deck password',
    lead: 'Use this code to choose a new password:',
  },
  'change-email': {
    subject: 'Confirm your new email for Kofa Deck',
    lead: 'Use this code to confirm your new email address:',
  },
}

export function codeEmail(code: string, purpose: CodePurpose) {
  const { subject, lead } = COPY[purpose]
  const note =
    'It works for 10 minutes. If you did not ask for it, you can ignore this email.'
  return {
    subject,
    text: `${lead}\n\n${code}\n\n${note}`,
    html: `<div style="font-family:system-ui,sans-serif;color:#282925;max-width:440px"><p>${lead}</p><p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:24px 0">${code}</p><p style="color:#61665a">${note}</p></div>`,
  }
}
