import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function NotFound() {
  const { t } = useTranslation()

  return (
    <div style={{
      maxWidth: '480px',
      margin: '0 auto',
      padding: '140px 20px 60px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '16px',
      textAlign: 'center',
      position: 'relative',
      zIndex: 1,
    }}>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '72px', color: 'var(--pink)', lineHeight: 1 }}>404</div>
      <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '22px', color: '#fff' }}>{t('notFound.title')}</h1>
      <p style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'rgba(255,180,220,0.5)', lineHeight: 1.7 }}>
        {t('notFound.message')}
      </p>
      <Link to="/" className="btn-primary" style={{ marginTop: '8px' }}>{t('notFound.back')}</Link>
    </div>
  )
}
