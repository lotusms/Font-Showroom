import { FiActivity, FiDownload, FiFileText, FiGrid, FiType, FiUsers } from 'react-icons/fi';
import AdminLayout from '../../components/AdminLayout';
import FontTester from '../../components/FontTester';
import { getSessionUser } from '../../lib/user-session';
import { getCookie, serializeSessionCookie, SESSION_COOKIE } from '../../lib/auth-session';

export default function AdminDashboard({ user, stats, fonts }) {
  return (
    <AdminLayout user={user} title="Dashboard">
      <div className="mb-[50px] flex items-end justify-between gap-[30px] max-md:flex-col max-md:items-start">
        <div>
          <h1 className="m-0 text-[clamp(50px,5.5vw,82px)] font-medium leading-[.9] tracking-[-.065em]">
            Good to see you, <em className="font-['Instrument_Serif'] font-normal text-[#f16a3d]">{user.name.split(' ')[0]}.</em>
          </h1>
        </div>
        <a href="/collection" className="flex gap-7 bg-[#20201e] px-[17px] py-[13px] text-[10px] uppercase tracking-[.1em] text-white">
          Open collection <span className="text-[#e7ff5f]">↗</span>
        </a>
      </div>

      <section className="mb-7 grid grid-cols-1 gap-px border border-[rgba(32,32,30,.22)] bg-[rgba(32,32,30,.22)] md:grid-cols-2 xl:grid-cols-4" aria-label="Collection statistics">
        <StatCard icon={<FiType />} label="Font files" value={stats.files.toLocaleString()} detail="Locally available" />
        <StatCard icon={<FiUsers />} label="Font families" value={stats.families.toLocaleString()} detail="Grouped by name" />
        <StatCard icon={<FiFileText />} label="Showcase assets" value={stats.images.toLocaleString()} detail="Ready for daily use" />
        <StatCard icon={<FiDownload />} label="Formats" value={stats.formats} detail="TTF & OTF collection" />
      </section>

      <section className="w-full">
        <article className="border border-[rgba(32,32,30,.22)] bg-[#f6f3ec] p-[25px]">
          <div className="mb-[5px] flex items-end justify-between border-b border-[rgba(32,32,30,.22)] pb-[17px]">
            <div>
              <span className="font-['DM_Mono'] text-[8px] uppercase tracking-[.12em] text-[#77756e]">Mini playground</span>
              <h2 className="mt-2 text-2xl tracking-[-.035em]">Try a font now</h2>
            </div>
            <a href="/playground" className="border-b border-current font-['DM_Mono'] text-[8px] uppercase tracking-[.1em]">Full playground ↗</a>
          </div>
          <FontTester fonts={fonts} compact />
        </article>
      </section>
    </AdminLayout>
  );
}

function StatCard({ icon, label, value, detail }) {
  return (
    <article className="flex min-h-[170px] flex-col bg-[#f6f3ec] p-5">
      <span className="grid h-[31px] w-[31px] place-items-center rounded-full bg-[#20201e] text-[#e7ff5f] [&>svg]:h-[14px] [&>svg]:w-[14px]">
        {icon}
      </span>
      <p className="mb-0 mt-auto font-['DM_Mono'] text-[8px] uppercase tracking-[.1em] text-[#77756e]">
        {label}<strong className="mt-[7px] block font-['DM_Sans'] text-[28px] font-medium tracking-[-.04em] text-[#20201e]">{value}</strong>
      </p>
      <small className="mt-2 text-[9px] text-[#99968e]">{detail}</small>
    </article>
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
        fonts: fonts.map((font) => ({
          id: font.id,
          name: font.name,
          imagePath: font.imagePath,
          imageUrl: font.imageUrl,
          variants: font.variants,
        })),
      },
    };
  } catch {
    res.setHeader('Set-Cookie', serializeSessionCookie('', { maxAge: 0 }));
    return { redirect: { destination: '/admin/login', permanent: false } };
  }
}
