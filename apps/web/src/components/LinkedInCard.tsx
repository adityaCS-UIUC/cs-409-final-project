import { BRAND, type Design } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';

// Mock LinkedIn profile card with the photo where LinkedIn puts it
export function LinkedInCard({ design, name, headline, initials, mobile, dark, warn, animate }: {
  design: Design; name: string; headline: string; initials: string; mobile: boolean; dark: boolean; warn?: boolean; animate?: boolean;
}) {
  const stage = dark ? '#0E0E0F' : '#EEEAE3', card = dark ? '#1C1F23' : '#FFFFFF', ink = dark ? '#F1EFEA' : '#171512', sub = dark ? '#A8A49C' : '#6B665E', line = dark ? '#2C3036' : '#E4DFD6';
  const avS = mobile ? '26.67cqw' : '19.19cqw', avL = mobile ? '4.1cqw' : '3.03cqw', avT = mobile ? '15.13cqw' : '12.63cqw', padT = mobile ? 'calc(13.3cqw + 12px)' : 'calc(6.8cqw + 12px)';
  return (
    <div className="flex items-center justify-center rounded-lg px-4 py-12 transition-colors duration-300" style={{ background: stage }}>
      <div className={animate ? 'drop' : undefined} style={{ width: '100%', maxWidth: mobile ? 390 : 792, containerType: 'inline-size', background: card, borderRadius: 10, overflow: 'hidden', boxShadow: '0 1px 2px rgba(0,0,0,.08), 0 8px 30px -12px rgba(0,0,0,.25)', position: 'relative', transition: 'max-width 400ms cubic-bezier(.2,.8,.2,1), background 300ms' }}>
        <div style={{ aspectRatio: mobile ? '3.5 / 1' : '4 / 1', overflow: 'hidden', position: 'relative' }}>
          <div style={{ width: mobile ? '114.286%' : '100%', marginLeft: mobile ? '-7.143%' : '0%', transition: 'width 400ms cubic-bezier(.2,.8,.2,1), margin 400ms cubic-bezier(.2,.8,.2,1)' }}>
            <BannerView design={design} />
          </div>
        </div>
        <div aria-hidden="true" style={{ position: 'absolute', left: avL, top: avT, width: avS, height: avS, borderRadius: '50%', background: '#D6CEC1', color: '#4A453E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '5.5cqw', border: `max(3px, .6cqw) solid ${card}`, boxShadow: warn ? '0 0 0 2px #C2671B' : 'none', outline: warn ? '2px dashed #C2671B' : 'none', outlineOffset: 2, transition: 'left 400ms, top 400ms, width 400ms, height 400ms' }}>
          {initials}
        </div>
        <div style={{ padding: `${padT} 3cqw 3cqw`, color: ink }}>
          <div style={{ fontSize: 'max(18px, 3cqw)', fontWeight: 600, letterSpacing: '-.01em' }}>{name || 'Your name'}</div>
          <div style={{ fontSize: 'max(14px, 2cqw)', marginTop: 4, lineHeight: 1.4 }}>{headline}</div>
          <div style={{ fontSize: 'max(12px, 1.8cqw)', marginTop: 6, color: sub }}>{BRAND.location} · 214 connections</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 14, borderTop: `1px solid ${line}`, paddingTop: 14 }}>
            <span style={{ background: dark ? '#F1EFEA' : '#171512', color: dark ? '#171512' : '#FAF8F4', borderRadius: 999, padding: '6px 14px', fontSize: 'max(12px, 1.8cqw)', fontWeight: 600 }}>Open to</span>
            <span style={{ border: `1px solid ${ink}`, borderRadius: 999, padding: '6px 14px', fontSize: 'max(12px, 1.8cqw)', fontWeight: 600 }}>Add profile section</span>
          </div>
        </div>
      </div>
    </div>
  );
}
