import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { appName, appUrl } from '@/lib/env'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { I18nProvider } from '@/lib/i18n/provider'
import { getLocale } from '@/lib/i18n/server'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    metadataBase: new URL(appUrl),
    title: {
      default: `${appName} — Demand Forecasting & Inventory Intelligence`,
      template: `%s · ${appName}`,
    },
    description: t.meta.description,
    applicationName: appName,
    keywords: [
      'AI demand forecasting',
      'inventory management',
      'supply chain',
      'Nestlé Indonesia',
      'FMCG',
      'what-if simulation',
    ],
    authors: [{ name: 'AI in Business Case Study' }],
    openGraph: {
      title: `${appName} — Demand Forecasting & Inventory Intelligence`,
      description: t.meta.ogDescription,
      type: 'website',
      locale: locale === 'en' ? 'en_US' : 'id_ID',
      siteName: appName,
    },
    robots: { index: true, follow: true },
  }
}

export const viewport: Viewport = {
  themeColor: '#0e1f1a',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale()
  const dictionary = getDictionary(locale)

  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body>
        <I18nProvider locale={locale} dictionary={dictionary}>
          {children}
        </I18nProvider>
      </body>
    </html>
  )
}
