import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Screen } from '../../components/Shell'
import { markRead, me, useStore } from '../../data/store'
import { ago } from '../../lib'
import { Bell, CircleCheckBig, Info, TriangleAlert } from '../../components/Icons'

export default function Notices() {
  const s = useStore()
  const u = me()!
  const list = s.notices.filter((n) => n.userId === u.id)
  const unreadIds = new Set(list.filter((n) => !n.read).map((n) => n.id))
  useEffect(() => { const t = setTimeout(markRead, 1500); return () => clearTimeout(t) }, [list.length])
  return (
    <Screen title="Notifications" back>
      <div className="page">
        {list.length === 0 && <div className="empty"><div className="e"><Bell size={26} /></div>No notifications yet.</div>}
        {list.map((n) => (
          <Link key={n.id} to={n.link ?? '#'} className={'li' + (unreadIds.has(n.id) ? ' unread' : '')}>
            <span className={'ic ' + (n.tone ?? 'info')}>{n.tone === 'good' ? <CircleCheckBig size={20} /> : n.tone === 'warn' ? <TriangleAlert size={20} /> : <Info size={20} />}</span>
            <span className="grow small">{n.text}<div className="tiny muted mt8">{ago(n.at)}</div></span>
          </Link>
        ))}
      </div>
    </Screen>
  )
}
