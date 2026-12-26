import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  render,
  Section,
  Text,
} from 'react-email'
import type { CodePurpose } from '../lib/auth/options.ts'

const COPY: Record<CodePurpose, { subject: string; title: string; lead: string }> = {
  'sign-in': {
    subject: 'Your Kofa Deck sign-in code',
    title: 'Come on in.',
    lead: 'Enter this code to sign in to Kofa Deck.',
  },
  'email-verification': {
    subject: 'Confirm your email for Kofa Deck',
    title: 'Nice to meet you.',
    lead: 'Enter this code to confirm your email address.',
  },
  'forget-password': {
    subject: 'Reset your Kofa Deck password',
    title: 'Let’s get you back in.',
    lead: 'Enter this code to choose a new password.',
  },
  'change-email': {
    subject: 'Confirm your new email for Kofa Deck',
    title: 'New address?',
    lead: 'Enter this code to confirm your new email address.',
  },
}
const EXPIRY = 'It works for 10 minutes.'
const SAFETY =
  'Didn’t ask for this? You can ignore this email. Keep the code to yourself: nobody from Kofa Deck will ask you for it.'

// The app's light colours from styles.css; email needs them written out.
const INK = '#282925'
const MUTED = '#6b6d65'
const FONT = "'Avenir Next', Avenir, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
/**
 * For apps that follow the device's dark mode; others keep the light design.
 * React Email puts backgrounds and padding on the cell inside `page` and `inner`.
 */
const DARK = `@media (prefers-color-scheme: dark) {
  .page, .page > table > tbody > tr > td { background-color: #171917 !important; }
  .card { background-color: #20231f !important; border-color: #3a4039 !important; }
  .ink { color: #f1eee6 !important; }
  .muted { color: #b1b1a8 !important; }
  .rule { border-color: #3a4039 !important; }
  .code { background-color: #f1eee6 !important; color: #282925 !important; }
}
@media (max-width: 480px) {
  .inner > tbody > tr > td { padding: 28px 24px 26px !important; }
  .code { font-size: 34px !important; letter-spacing: 8px !important; }
}`

export function CodeEmail({
  code,
  purpose,
  siteUrl,
}: {
  code: string
  purpose: CodePurpose
  /** Where the pictures and links live, without a slash at the end. */
  siteUrl: string
}) {
  const { title, lead } = COPY[purpose]
  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{DARK}</style>
      </Head>
      <Preview>{`${lead} ${EXPIRY}`}</Preview>
      <Body
        className="page"
        style={{ margin: 0, backgroundColor: '#f6f5f1', fontFamily: FONT }}
      >
        <Container style={{ maxWidth: 520, padding: '36px 16px 44px' }}>
          <Section
            className="card"
            style={{
              backgroundColor: '#fbfaf7',
              border: '1px solid #e4e2dc',
              borderRadius: 16,
              overflow: 'hidden',
            }}
          >
            <Img
              src={`${siteUrl}/email/kofa-moves.gif`}
              alt="Kofa Deck"
              width="486"
              style={{
                width: '100%',
                height: 'auto',
                backgroundColor: '#e9dfcd',
                color: INK,
                fontSize: 22,
                fontWeight: 600,
              }}
            />
            <Section className="inner" style={{ padding: '36px 40px 32px' }}>
              <Heading
                className="ink"
                style={{
                  margin: 0,
                  color: INK,
                  fontSize: 30,
                  lineHeight: '36px',
                  fontWeight: 600,
                  letterSpacing: '-0.6px',
                }}
              >
                {title}
              </Heading>
              <Text
                className="muted"
                style={{
                  margin: '8px 0 0',
                  color: MUTED,
                  fontSize: 16,
                  lineHeight: '24px',
                }}
              >
                {lead}
              </Text>
              {/* One run of text, so it copies cleanly and phones can fill it in. */}
              <Text
                className="code"
                style={{
                  margin: '26px 0 0',
                  padding: '20px 0 20px 12px',
                  borderRadius: 12,
                  backgroundColor: INK,
                  color: '#f6f5f1',
                  fontSize: 40,
                  lineHeight: '48px',
                  fontWeight: 600,
                  letterSpacing: 12,
                  textAlign: 'center',
                }}
              >
                {code}
              </Text>
              <Text
                className="muted"
                style={{
                  margin: '12px 0 0',
                  color: MUTED,
                  fontSize: 14,
                  lineHeight: '20px',
                }}
              >
                {EXPIRY}
              </Text>
              <Hr
                className="rule"
                style={{ margin: '28px 0 20px', borderColor: '#e4e2dc' }}
              />
              <Text
                className="muted"
                style={{ margin: 0, color: MUTED, fontSize: 13, lineHeight: '20px' }}
              >
                {SAFETY}
              </Text>
            </Section>
          </Section>
          <Text
            className="muted"
            style={{
              margin: '20px 0 0',
              color: MUTED,
              fontSize: 13,
              lineHeight: '20px',
              textAlign: 'center',
            }}
          >
            <Link
              href={siteUrl}
              className="ink"
              style={{ color: INK, fontWeight: 600, textDecoration: 'none' }}
            >
              Kofa Deck
            </Link>
            , an open-source presentation studio
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

/** The message to send: the design above, and the same words as plain text. */
export async function codeEmail(code: string, purpose: CodePurpose, siteUrl: string) {
  const { subject, lead } = COPY[purpose]
  const site = siteUrl.replace(/\/+$/, '')
  return {
    subject,
    text: `${lead}\n\n${code}\n\n${EXPIRY}\n\n${SAFETY}\n\nKofa Deck\n${site}\n`,
    html: await render(<CodeEmail code={code} purpose={purpose} siteUrl={site} />),
  }
}
