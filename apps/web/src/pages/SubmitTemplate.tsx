import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ANY_COLLEGE, ART_KEYS, ART_NAMES, COLLEGES, designFor, FONTS, PALETTES, TEMPLATE_STYLES, TEMPLATE_TAGS, type ArtKey, type FontKey, type PaletteKey, type TextPos } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';
import { api, ApiError, type Template } from '../api';
import { validateBackgroundFile } from '../background';
import { useMe } from '../auth';
import { AppHeader, Page } from '../components/Shell';
import { BackgroundCropper } from '../components/BackgroundCropper';
import { Seg, Switch } from '../components/ui';

const STATUS_LABEL: Record<Template['status'], string> = { PENDING: 'In review', APPROVED: 'Approved', FEATURED: 'Featured', REJECTED: 'Not accepted' };

export function SubmitTemplate() {
  const user = useMe().data!;
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: '', art: 'quad' as ArtKey, palette: 'auto' as PaletteKey | 'auto', fonts: 'campus' as FontKey, pos: 'right' as TextPos, logo: true, upper: false, college: ANY_COLLEGE, style: 'Minimal' as (typeof TEMPLATE_STYLES)[number], tag: 'Career fair' as (typeof TEMPLATE_TAGS)[number] });
  const [backgroundId, setBackgroundId] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const uploading = !!pendingFile;
  const [slots, setSlots] = useState({ headlineLabel: 'Headline', sublineLabel: 'Subline', headlineDefault: '', sublineDefault: '' });
  const [err, setErr] = useState<string | null>(null);
  const mine = useQuery({ queryKey: ['templates', 'mine'], queryFn: () => api<{ templates: Template[] }>('/api/templates/mine').then((r) => r.templates) });
  const submit = useMutation({
    mutationFn: () => api<{ template: Template }>('/api/templates', { method: 'POST', json: { ...form, ...slots, backgroundId, palette: form.palette === 'auto' ? null : form.palette } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['templates', 'mine'] }); setForm({ ...form, name: '' }); setErr(null); },
    onError: (e) => setErr(e instanceof ApiError ? e.message : 'Could not submit.'),
  });
  const asTemplate = { ...slots, backgroundId, art: form.art, palette: form.palette === 'auto' ? null : form.palette, fonts: form.fonts, pos: form.pos, logo: form.logo, upper: form.upper };
  const preview = designFor(asTemplate, user.profile);
  const onSubmit = (e: FormEvent) => { e.preventDefault(); if (form.name.trim().length < 2) return setErr('Give the template a name.'); submit.mutate(); };
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm({ ...form, [k]: v });

  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <Page>
        <Link to="/templates" className="text-[15px] font-medium hover:underline">← Templates</Link>
        <h1 className="enter mt-4 text-[40px] leading-none font-semibold tracking-tight">Submit a template</h1>
        <p className="enter enter-1 mt-2 max-w-[60ch] text-[15px] text-muted">Student designers and RSO officers can propose templates. Pick an art style, lock the palette or let it follow each student's college, and tag it so people can find it. An administrator reviews it before it appears in the gallery.</p>
        <form onSubmit={onSubmit} className="enter enter-2 mt-8 grid gap-10 lg:grid-cols-[400px_1fr]" noValidate>
          <div className="space-y-5">
            <label className="label">Template name<input className="field mt-1.5 font-normal" value={form.name} maxLength={40} onChange={(e) => set('name', e.target.value)} placeholder="Illini Robotics 2027" /></label>
            <div>
              <span className="label">Background image</span>
              <input id="background-upload" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
                try { validateBackgroundFile(file); setErr(null); setPendingFile(file); }
                catch (error) { setErr(error instanceof Error ? error.message : 'Could not use that image.'); }
              }} />
              {!backgroundId && !pendingFile && (
                <>
                  <label htmlFor="background-upload" className="btn-secondary mt-1.5 inline-flex h-10 cursor-pointer px-4 text-sm">Choose image…</label>
                  <p className="mt-2 text-[13px] text-muted">PNG, JPEG, or WebP, up to 10 MB. You’ll reposition and zoom it to fit before it’s saved. Backgrounds are public; upload artwork you have permission to share.</p>
                </>
              )}
              {pendingFile && <BackgroundCropper file={pendingFile} onDone={(id) => { setBackgroundId(id); setPendingFile(null); }} onCancel={() => setPendingFile(null)} />}
              {backgroundId && !pendingFile && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span className="text-[13px] text-ink">Background image set.</span>
                  <label htmlFor="background-upload" className="link cursor-pointer text-sm">Change image</label>
                  <button type="button" className="link text-sm" onClick={() => setBackgroundId(null)}>Use built-in art instead</button>
                </div>
              )}
            </div>
            <fieldset className="space-y-3 rounded-md border border-line p-4">
              <legend className="px-1 text-sm font-semibold">Text slots</legend>
              <p className="text-[13px] text-muted">Name the two editable slots. Leave default text empty to use each student's name and academic details.</p>
              <label className="label">Headline slot label<input className="field mt-1.5" maxLength={30} value={slots.headlineLabel} onChange={(e) => setSlots({ ...slots, headlineLabel: e.target.value })} /></label>
              <label className="label">Headline default<input className="field mt-1.5" maxLength={40} placeholder="Student's name" value={slots.headlineDefault} onChange={(e) => setSlots({ ...slots, headlineDefault: e.target.value })} /></label>
              <label className="label">Subline slot label<input className="field mt-1.5" maxLength={30} value={slots.sublineLabel} onChange={(e) => setSlots({ ...slots, sublineLabel: e.target.value })} /></label>
              <label className="label">Subline default<input className="field mt-1.5" maxLength={64} placeholder="Major · Class year" value={slots.sublineDefault} onChange={(e) => setSlots({ ...slots, sublineDefault: e.target.value })} /></label>
            </fieldset>
            <div><span className="label">Built-in art style{backgroundId ? ' (used when no upload is selected)' : ''}</span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {ART_KEYS.map((a) => <button key={a} type="button" aria-pressed={form.art === a} onClick={() => set('art', a)} className="overflow-hidden rounded-sm" style={{ outline: form.art === a ? '2px solid #171512' : '1px solid rgba(23,21,18,.12)', outlineOffset: 1 }} title={ART_NAMES[a]}><BannerView design={{ ...preview, backgroundId: undefined, art: a }} /></button>)}
              </div>
            </div>
            <div><span className="label">Palette</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <button type="button" aria-pressed={form.palette === 'auto'} onClick={() => set('palette', 'auto')} className="h-12 rounded-md border px-3 text-[13px] font-medium" style={{ borderColor: form.palette === 'auto' ? '#171512' : '#D9D3C8' }}>Student's college</button>
                {(Object.keys(PALETTES) as PaletteKey[]).map((k) => <button key={k} type="button" aria-pressed={form.palette === k} title={PALETTES[k].name} onClick={() => set('palette', k)} className="h-12 w-12 overflow-hidden rounded-md" style={{ outline: form.palette === k ? '2px solid #171512' : '1px solid rgba(23,21,18,.12)', outlineOffset: 1 }}><span className="block h-2/3" style={{ background: PALETTES[k].bg }} /><span className="block h-1/3" style={{ background: PALETTES[k].accent }} /></button>)}
              </div>
            </div>
            <div><span className="label">Type pairing</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">{(Object.keys(FONTS) as FontKey[]).map((k) => <button key={k} type="button" aria-pressed={form.fonts === k} onClick={() => set('fonts', k)} className="h-12 rounded-md border bg-white px-3 text-left text-[17px]" style={{ fontFamily: `"${FONTS[k].h}",sans-serif`, fontWeight: FONTS[k].hw, borderColor: form.fonts === k ? '#171512' : '#D9D3C8' }}>{FONTS[k].name}</button>)}</div>
            </div>
            <div><span className="label">Text position</span><Seg<TextPos> className="mt-1.5 w-full [&>button]:flex-1" value={form.pos} options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }]} onChange={(pos) => set('pos', pos)} /></div>
            <div className="divide-y divide-line border-y border-line"><Switch on={form.logo} label="College wordmark on by default" onToggle={() => set('logo', !form.logo)} /><Switch on={form.upper} label="Uppercase headline" onToggle={() => set('upper', !form.upper)} /></div>
            <div className="grid grid-cols-3 gap-3">
              <label className="label">College<select className="field mt-1.5 h-11 font-normal" value={form.college} onChange={(e) => set('college', e.target.value)}><option value={ANY_COLLEGE}>Any college</option>{COLLEGES.map((c) => <option key={c.key} value={c.key}>{c.key}</option>)}</select></label>
              <label className="label">Style<select className="field mt-1.5 h-11 font-normal" value={form.style} onChange={(e) => set('style', e.target.value as typeof form.style)}>{TEMPLATE_STYLES.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label className="label">Tag<select className="field mt-1.5 h-11 font-normal" value={form.tag} onChange={(e) => set('tag', e.target.value as typeof form.tag)}>{TEMPLATE_TAGS.map((s) => <option key={s}>{s}</option>)}</select></label>
            </div>
            {err && <p role="alert" className="text-[13px] text-danger">{err}</p>}
            <button type="submit" disabled={submit.isPending || uploading} className="btn-primary">{submit.isPending ? 'Submitting…' : 'Submit for review'}</button>
            {submit.isSuccess && <p className="text-[14px] text-ink">Thanks. It is in the review queue; you will see it below with its status.</p>}
          </div>
          <div>
            <div className="sticky top-6">
              <BannerView design={preview} live className="rounded-md" />
              <p className="mt-2 text-[13px] text-muted">Previewed with your own details, as every student will see it.</p>
              {mine.data && mine.data.length > 0 && (
                <section className="mt-10"><h2 className="text-[15px] font-semibold">My submissions</h2>
                  <ul className="mt-2 divide-y divide-line border-y border-line text-[14px]">{mine.data.map((t) => <li key={t.id} className="flex items-center justify-between py-2.5"><span>{t.name} <span className="text-muted">· {t.style} · {t.tag}</span></span><span className={`rounded-sm px-2 py-0.5 text-[12px] font-medium ${t.status === 'REJECTED' ? 'bg-[#FBE9E4] text-danger' : t.status === 'PENDING' ? 'bg-paper-2 text-muted' : 'bg-[#E6F2EA] text-[#1F6B3A]'}`}>{STATUS_LABEL[t.status]}</span></li>)}</ul>
                </section>
              )}
            </div>
          </div>
        </form>
      </Page>
    </div>
  );
}
