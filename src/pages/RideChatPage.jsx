import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Send } from "lucide-react";
import { Empty, ErrorState, Spinner } from "../components/ui";
import { useAuth } from "../context/auth";
import { useToast } from "../context/toast";
import { useLive } from "../hooks/useLive";
import { rideRef } from "../services/rides";
import { messagesQuery, sendMessage } from "../services/social";
import { isParticipant } from "../utils/booking";
import { dateTime } from "../utils/format";
import { errorMessage } from "../utils/errors";

const QUICK = ["On my way (2 mins)", "At the metro gate", "Auto arrived!", "Sharing live split now"];

export default function RideChatPage() {
  const { rideId } = useParams();
  const { user, displayName } = useAuth();
  const toast = useToast();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottom = useRef(null);
  const ride = useLive(`ride:${rideId}`, () => rideRef(rideId));
  const member = isParticipant(ride.data, user.uid);
  const messages = useLive(member ? `messages:${rideId}` : null, () => messagesQuery(rideId));
  const count = messages.data?.length;

  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [count]);

  const send = async (value) => {
    if (!value.trim() || sending) return;
    setSending(true);
    try { await sendMessage(rideId, user, displayName, value); setText(""); }
    catch (e) { toast(errorMessage(e), "error"); }
    finally { setSending(false); }
  };

  if (ride.loading) return <Spinner />;
  if (ride.error || !ride.data) return <ErrorState message={ride.error ? errorMessage(ride.error) : "Ride not found."} />;
  if (!member) return <ErrorState message="Chat opens once the host accepts your request." />;

  return (
    <div className="chat">
      <header className="chat-head"><Link to={`/ride/${rideId}`} className="icon-btn" aria-label="Back to ride"><ArrowLeft size={20} /></Link><div><strong>Ride chat</strong><br /><small>{ride.data.pickupHub} → {ride.data.dropHub} · {ride.data.riders.length} people</small></div></header>
      <div className="chat-log" role="log">
        {messages.loading ? <Spinner /> : messages.error ? <ErrorState message={errorMessage(messages.error)} />
          : count === 0 ? <Empty title="No messages yet"><span>Say hello and agree on a meeting point.</span></Empty>
            : messages.data.map((m) => (
              <div key={m.id} className={`bubble ${m.senderId === user.uid ? "mine" : ""}`}>
                {m.senderId !== user.uid && <strong>{m.senderName}</strong>}
                <span>{m.text}</span>
                <time>{dateTime(m.createdAt) || "Sending…"}</time>
              </div>
            ))}
        <div ref={bottom} />
      </div>
      <div className="chat-compose">
        <div className="chips scroll">{QUICK.map((q) => <button type="button" className="chip" key={q} onClick={() => send(q)}>{q}</button>)}</div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <input aria-label="Message" placeholder="Message your ride group…" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn btn-primary" aria-label="Send" disabled={sending || !text.trim()}><Send size={18} /></button>
        </form>
      </div>
    </div>
  );
}
