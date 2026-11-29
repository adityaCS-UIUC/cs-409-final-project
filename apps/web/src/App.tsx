import { Route, Routes, Link } from 'react-router';
import { RequireAdmin, RequireAuth } from './auth';
import { Landing } from './pages/Landing';
import { SignIn } from './pages/SignIn';
import { Setup } from './pages/Setup';
import { Gallery } from './pages/Gallery';
import { Editor } from './pages/Editor';
import { Preview } from './pages/Preview';
import { Export } from './pages/Export';
import { Library } from './pages/Library';
import { SharePage } from './pages/SharePage';
import { SubmitTemplate } from './pages/SubmitTemplate';
import { Admin } from './pages/Admin';
import { RenderPage } from './pages/RenderPage';

function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">That page does not exist.</h1>
      <p className="mt-3 text-muted">Check the link, or go back to your templates.</p>
      <Link to="/templates" className="btn-secondary mt-6">Go to templates</Link>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/render" element={<RenderPage />} />
      <Route path="/b/:code" element={<SharePage />} />
      <Route element={<RequireAuth needProfile={false} />}>
        <Route path="/setup" element={<Setup />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route path="/templates" element={<Gallery />} />
        <Route path="/library" element={<Library />} />
        <Route path="/submit" element={<SubmitTemplate />} />
        <Route path="/banners/:id/edit" element={<Editor />} />
        <Route path="/banners/:id/preview" element={<Preview />} />
        <Route path="/banners/:id/export" element={<Export />} />
      </Route>
      <Route element={<RequireAdmin />}>
        <Route path="/admin" element={<Admin />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
