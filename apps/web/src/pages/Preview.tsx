import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { canvasMeasure, overlapCheck } from '@bannerly/banner';
import { useFontsReady } from '@bannerly/banner/react';
import { api, initials, type Banner } from '../api';
import { Spinner, useMe } from '../auth';
import { useBanner, useSetBanner } from '../hooks';
import { LinkedInCard } from '../components/LinkedInCard';
import { FlowHeader } from '../components/Shell';
import { useToast } from '../components/Toast';
import { Seg } from '../components/ui';

export function Preview() {
  const { id } = useParams();
  const me = useMe();
  const nav = useNavigate();
  const toast = useToast();
  const banner = useBanner(id);
  const setBanner = useSetBanner();
  const fontsReady = useFontsReady();
  const [mobile, setMobile] = useState(false), [dark, setDark] = useState(false);
  const measure = useMemo(() => canvasMeasure(), []);
  const d = banner.data?.design;
  const wD = useMemo(() => (d ? overlapCheck(d, false, measure) : null), [d, measure, fontsReady]);
  const wM = useMemo(() => (d ? overlapCheck(d, true, measure) : null), [d, measure, fontsReady]);
  if (banner.isError) return <div className="p-10 text-center text-danger">That banner could not be loaded.</div>;
  if (!banner.data || !me.data || !d) return <Spinner label="Opening preview" />;
  const b = banner.data, user = me.data, wNow = mobile ? wM : wD;
  const fixPos = async () => {
    const r = await api<{ banner: Banner }>(`/api/banners/${b.id}`, { method: 'PATCH', json: { design: { ...d, pos: 'right' } } });
    setBanner(r.banner); toast('Text moved right. Undo is available in the editor.');
  };
  return (
    <div className="min-h-screen">
      <FlowHeader bannerId={b.id} templateName={b.templateName ?? ''} step="preview" back={{ to: `/banners/${b.id}/edit`, label: 'Editor' }}
        right={<button type="button" onClick={() => nav(`/banners/${b.id}/export`)} className="btn-primary h-10 px-4 text-sm">Export</button>} />
      <main className="mx-auto max-w-[1328px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="enter flex flex-wrap items-center gap-x-6 gap-y-3">
          <Seg ariaLabel="Device" value={mobile ? 'mobile' : 'desktop'} options={[{ value: 'desktop', label: 'Desktop' }, { value: 'mobile', label: 'Mobile crop' }]} onChange={(v) => setMobile(v === 'mobile')} />
          <Seg ariaLabel="Theme" value={dark ? 'dark' : 'light'} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} onChange={(v) => setDark(v === 'dark')} />
          <div className="ml-auto flex gap-5 text-sm">
            {([['Desktop', wD], ['Mobile', wM]] as const).map(([label, w]) => <span key={label} className="text-muted">{label} <b className={`font-medium ${w ? 'text-warn' : 'text-ink'}`}>{w ? `Photo covers ${w}` : 'Clear'}</b></span>)}
          </div>
        </div>
        {wNow && (
          <div role="alert" className="enter mt-5 flex flex-wrap items-center gap-4 rounded-md border border-[#F0C9A2] bg-[#FDF4EA] px-4 py-3 text-[15px]">
            <span className="text-warn">◆</span>
            <span>Your profile photo covers part of your {wNow}{mobile ? ' in the mobile crop.' : ' on desktop.'}</span>
            <span className="ml-auto flex items-center gap-4">
              <button type="button" onClick={fixPos} className="btn-ghost h-10">Move text right</button>
              <Link to={`/banners/${b.id}/edit`} className="link">Edit</Link>
            </span>
          </div>
        )}
        <div className="mt-5">
          <LinkedInCard design={d} name={user.name} headline={`${user.profile.major ?? 'Student'} student at the University of Illinois Urbana-Champaign`} initials={initials(user.name)} mobile={mobile} dark={dark} warn={!!wNow} animate />
        </div>
        <p className="mt-3 text-[13px] text-muted">Simulated profile card. The photo circle sits where LinkedIn places it.</p>
      </main>
    </div>
  );
}
