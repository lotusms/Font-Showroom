import MemberLayout from '../../components/MemberLayout';
import { getSessionUser } from '../../lib/user-session';

export default function ProfilePage({ user }) {
  const fullName = `${user.firstName} ${user.lastName}`.trim() || user.email.split('@')[0];
  return (
    <MemberLayout user={user} title="Profile">
      <header className="member-page-heading">
        <span className="eyebrow dark"><i /> My account</span>
        <h1>Your <em>profile.</em></h1>
        <p>Review the account information attached to your Font Showroom access.</p>
      </header>

      <section className="profile-card">
        <div className="profile-identity">
          {user.photoURL ? <img src={user.photoURL} alt="" /> : <span>{fullName.slice(0, 1).toUpperCase()}</span>}
          <div><strong>{fullName}</strong><p>{user.email}</p><small>{user.role}</small></div>
        </div>
        <dl className="profile-details">
          <div><dt>First name</dt><dd>{user.firstName || '—'}</dd></div>
          <div><dt>Last name</dt><dd>{user.lastName || '—'}</dd></div>
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Access role</dt><dd>{user.role === 'admin' ? 'Administrator' : 'Member'}</dd></div>
        </dl>
        <a href="/member/settings" className="profile-edit-link">Edit account settings <span>↗</span></a>
      </section>
    </MemberLayout>
  );
}

export async function getServerSideProps({ req }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return { redirect: { destination: '/admin/login', permanent: false } };
    return { props: { user } };
  } catch {
    return { redirect: { destination: '/admin/login', permanent: false } };
  }
}
