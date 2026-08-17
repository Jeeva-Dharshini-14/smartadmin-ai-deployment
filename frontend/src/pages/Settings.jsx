import { useAuth } from '../context/AuthContext'

export default function Settings() {
  const { user, logout, isFirebaseConfigured } = useAuth()

  return (
    <div className="grid grid-cols-2 gap-5">
      <div className="card p-5">
        <h3 className="font-display font-semibold text-[14px] mb-4">School Profile</h3>
        <div className="flex flex-col gap-3.5">
          <div>
            <label className="text-[11.5px] font-medium text-inkfaint">School Name</label>
            <input className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px]" defaultValue="Greenwood Public School" />
          </div>
          <div>
            <label className="text-[11.5px] font-medium text-inkfaint">Academic Year</label>
            <input className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px]" defaultValue="2026 – 2027" />
          </div>
          <div>
            <label className="text-[11.5px] font-medium text-inkfaint">Administrator</label>
            <input className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px]" defaultValue={user?.name || user?.email} readOnly />
          </div>
        </div>
        <button className="btn-primary mt-4">Save Changes</button>
      </div>

      <div className="card p-5">
        <h3 className="font-display font-semibold text-[14px] mb-3">Environment</h3>
        <div className="flex items-center justify-between py-1.5">
          <span className="text-[13px]">Authentication</span>
          <span className={`badge ${isFirebaseConfigured ? 'bg-successsoft text-success' : 'bg-warningsoft text-warning'}`}>
            {isFirebaseConfigured ? 'Firebase Auth' : 'Dev mode'}
          </span>
        </div>
        <p className="text-[12px] text-inkfaint mb-4">
          {isFirebaseConfigured
            ? 'Signed in with a real Firebase project.'
            : 'Set VITE_FIREBASE_* in frontend/.env to enable real Firebase Authentication.'}
        </p>

        <h3 className="font-display font-semibold text-[14px] mt-5 mb-3">AI Confidence Threshold</h3>
        <p className="text-[12px] text-inkfaint mb-2">
          Fields below this confidence are flagged in the Review Queue. Configured server-side via
          CONFIDENCE_THRESHOLD in backend/.env (default 0.80).
        </p>

        <button className="btn-danger-ghost mt-5" onClick={logout}>Log out</button>
      </div>
    </div>
  )
}
