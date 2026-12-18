import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from '@react-email/components'

interface EmailChangeEmailProps {
  siteName: string
  oldEmail: string
  email: string
  newEmail: string
  confirmationUrl: string
}

export const EmailChangeEmail = ({
  siteName,
  oldEmail,
  email,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => {
  const from = oldEmail || email
  const to = newEmail || email
  return (
    <Html lang="fr" dir="ltr">
      <Head />
      <Preview>Confirmez votre nouvelle adresse e-mail {siteName}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>{siteName}</Text>
          <Heading style={h1}>Confirmez votre nouvel e-mail</Heading>
          <Text style={text}>
            Vous avez demandé à remplacer l'adresse e-mail de votre compte{' '}
            {siteName} (
            <Link href={`mailto:${from}`} style={link}>
              {from}
            </Link>
            ) par{' '}
            <Link href={`mailto:${to}`} style={link}>
              {to}
            </Link>
            .
          </Text>
          <Button style={button} href={confirmationUrl}>
            Confirmer le changement
          </Button>
          <Text style={footer}>
            Si vous n'êtes pas à l'origine de cette demande, vous pouvez
            ignorer cet e-mail : votre adresse restera inchangée.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export default EmailChangeEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '20px 25px' }
const brand = {
  fontSize: '18px',
  fontWeight: 'bold' as const,
  color: '#1A5CDF',
  letterSpacing: '1px',
  margin: '0 0 24px',
}
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#111111',
  margin: '0 0 20px',
}
const text = {
  fontSize: '14px',
  color: '#55575d',
  lineHeight: '1.5',
  margin: '0 0 25px',
}
const link = { color: '#1A5CDF', textDecoration: 'underline' }
const button = {
  backgroundColor: '#1A5CDF',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 'bold' as const,
  borderRadius: '8px',
  padding: '12px 20px',
  textDecoration: 'none',
}
const footer = { fontSize: '12px', color: '#999999', margin: '30px 0 0' }
