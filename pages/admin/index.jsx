import { FiActivity, FiDownload, FiFileText, FiGrid, FiType, FiUsers } from 'react-icons/fi';
import AdminLayout from '../../components/AdminLayout';
import { getSessionUser } from '../../lib/user-session';
import { getCookie, serializeSessionCookie, SESSION_COOKIE } from '../../lib/auth-session';

export default function AdminDashboard({ user, stats }) {
  return (
    <AdminLayout user={user} title="Dashboard">
            <div className="admin-welcome">
              <div>
                <h1>Good to see you, <em>{user.name.split(' ')[0]}.</em></h1>
              </div>
              <a href="/collection">Open collection <span>↗</span></a>
            </div>

            <section className="admin-stats" aria-label="Collection statistics">
              <article><span><FiType /></span><p>Font files<strong>{stats.files.toLocaleString()}</strong></p><small>Locally available</small></article>
              <article><span><FiUsers /></span><p>Font families<strong>{stats.families.toLocaleString()}</strong></p><small>Grouped by name</small></article>
              <article><span><FiFileText /></span><p>Showcase assets<strong>{stats.images.toLocaleString()}</strong></p><small>Ready for daily use</small></article>
              <article><span><FiDownload /></span><p>Formats<strong>{stats.formats}</strong></p><small>TTF & OTF collection</small></article>
            </section>

            <section className="admin-panels">
              <article className="admin-panel admin-collection-panel">
                <div className="admin-panel-heading">
                  <div><span>Collection</span><h2>Your type archive</h2></div>
                  <a href="/collection">View all ↗</a>
                </div>
                <div className="admin-type-samples">
                  <div><span>Aa</span><p>Display<small>Expressive headlines and campaign type</small></p></div>
                  <div><span>Aa</span><p>Serif<small>Editorial rhythm and readable detail</small></p></div>
                  <div><span>Aa</span><p>Script<small>Personal lettering and signature forms</small></p></div>
                </div>
              </article>

              <article className="admin-panel admin-quick-panel">
                <div className="admin-panel-heading">
                  <div><span>Quick actions</span><h2>Keep exploring</h2></div>
                </div>
                <a href="/playground"><span><FiActivity /></span><p>Open playground<small>Test custom text and styles</small></p><b>↗</b></a>
                <a href="/"><span><FiGrid /></span><p>Visit homepage<small>See today’s featured font</small></p><b>↗</b></a>
              </article>
            </section>
    </AdminLayout>
  );
}

export async function getServerSideProps({ req, res }) {
  try {
    const account = await getSessionUser(req);
    if (!account) return { redirect: { destination: '/admin/login', permanent: false } };
    if (account.role !== 'admin') return { redirect: { destination: '/member/profile', permanent: false } };
    const sessionCookie = getCookie(req, SESSION_COOKIE);
    if (sessionCookie) res.setHeader('Set-Cookie', serializeSessionCookie(sessionCookie));
    const { loadFontCatalog } = await import('../../lib/font-catalog');
    const fonts = await loadFontCatalog();
    const fontFiles = fonts.flatMap((font) => font.variants);
    return {
      props: {
        user: {
          name: `${account.firstName} ${account.lastName}`.trim() || account.email?.split('@')[0] || 'Admin',
          email: account.email || '',
          picture: account.photoURL || '',
          role: account.role,
        },
        stats: {
          files: fontFiles.length,
          families: fonts.length,
          images: fonts.filter((font) => font.imagePath).length,
          formats: [...new Set(fontFiles.map((file) => file.extension.toUpperCase()))].join(' · '),
        },
      },
    };
  } catch {
    res.setHeader('Set-Cookie', serializeSessionCookie('', { maxAge: 0 }));
    return { redirect: { destination: '/admin/login', permanent: false } };
  }
}
