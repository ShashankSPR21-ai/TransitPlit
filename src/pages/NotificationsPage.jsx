import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { Empty, ErrorState, PageHeader, Spinner } from "../components/ui";
import { useAuth } from "../context/auth";
import { useToast } from "../context/toast";
import { useLive } from "../hooks/useLive";
import { markAllRead, markRead, myNotificationsQuery, removeNotification } from "../services/notifications";
import { timeAgo } from "../utils/format";
import { errorMessage } from "../utils/errors";

export default function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { data = [], loading, error } = useLive(`notifications:page:${user.uid}`, () => myNotificationsQuery(user.uid));
  const safe = (p) => p.catch((e) => toast(errorMessage(e), "error"));
  return (
    <div className="page narrow">
      <PageHeader title="Notifications" actions={data.some((n) => !n.read) && <button type="button" className="btn btn-outline" onClick={() => safe(markAllRead(data))}>Mark all read</button>} />
      {loading ? <Spinner /> : error ? <ErrorState message={errorMessage(error)} /> : data.length === 0 ? <Empty title="You're all caught up" />
        : data.map((n) => (
          <div key={n.id} className={`card list-row ${n.read ? "" : "unread"}`}>
            <Link to={`/ride/${n.rideId}`} onClick={() => !n.read && safe(markRead(n.id))}><strong>{n.title}</strong><br /><span>{n.body}</span><br /><small className="muted">{timeAgo(n.createdAt)}</small></Link>
            <button type="button" className="icon-btn" aria-label="Delete notification" onClick={() => safe(removeNotification(n.id))}><Trash2 size={16} /></button>
          </div>
        ))}
    </div>
  );
}
