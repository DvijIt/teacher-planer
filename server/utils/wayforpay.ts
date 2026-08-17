import crypto from 'node:crypto'

interface WayForPayConfig {
  merchantAccount: string
  merchantSecretKey: string
  merchantDomainName: string
}

export function createWayForPaySignature(
  data: string[],
  secretKey: string,
): string {
  const signString = data.join(';')
  return crypto
    .createHmac('md5', secretKey)
    .update(signString)
    .digest('hex')
}

export function generateOrderReference(): string {
  return `EDU-${Date.now()}-${Math.random().toString(36).substring(7)}`
}

export function createPaymentRequest(
  config: WayForPayConfig,
  params: {
    orderReference: string
    amount: number
    currency?: string
    productName: string
    productCount?: number
    clientEmail?: string
    clientPhone?: string
    returnUrl: string
    serviceUrl: string
  },
) {
  const orderDate = Math.floor(Date.now() / 1000)
  const currency = params.currency ?? 'UAH'
  const productCount = params.productCount ?? 1
  const productPrice = params.amount

  const signatureData = [
    config.merchantAccount,
    config.merchantDomainName,
    params.orderReference,
    orderDate.toString(),
    params.amount.toString(),
    currency,
    params.productName,
    productCount.toString(),
    productPrice.toString(),
  ]

  const signature = createWayForPaySignature(signatureData, config.merchantSecretKey)

  return {
    merchantAccount: config.merchantAccount,
    merchantDomainName: config.merchantDomainName,
    merchantSignature: signature,
    orderReference: params.orderReference,
    orderDate,
    amount: params.amount,
    currency,
    productName: [params.productName],
    productCount: [productCount],
    productPrice: [productPrice],
    clientEmail: params.clientEmail,
    clientPhone: params.clientPhone,
    returnUrl: params.returnUrl,
    serviceUrl: params.serviceUrl,
    language: 'UA',
  }
}

export function verifyWebhookSignature(
  payload: any,
  secretKey: string,
): boolean {
  const signatureData = [
    payload.merchantAccount,
    payload.orderReference,
    payload.amount.toString(),
    payload.currency,
    payload.authCode,
    payload.cardPan,
    payload.transactionStatus,
    payload.reasonCode.toString(),
  ]

  const expectedSignature = createWayForPaySignature(signatureData, secretKey)
  return payload.merchantSignature === expectedSignature
}
