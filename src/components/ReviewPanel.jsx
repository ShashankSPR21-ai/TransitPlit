import { useState } from "react";
import { useToast } from "../context/toast";
import { useLive } from "../hooks/useLive";
import { reviewsByQuery, submitReview } from "../services/social";
import { errorMessage } from "../utils/errors";
import { Stars } from "./ui";

function ReviewForm({ ride, uid, name, person }) {
  const toast = useToast();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await submitReview({ rideId: ride.id, reviewerId: uid, reviewerName: name, revieweeId: person.uid, rating, text }); toast("Review posted."); }
    catch (err) { toast(errorMessage(err), "error"); setBusy(false); }
  };
  return (
    <form className="stack" onSubmit={submit}>
      <strong>Rate {person.name} ({person.uid === ride.hostUid ? "driver" : "passenger"})</strong>
      <div className="row">
        <select aria-label="Rating" value={rating} onChange={(e) => setRating(e.target.value)}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>)}</select>
        <input aria-label="Written review" placeholder="Optional comment" maxLength={600} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-outline" disabled={busy}>Post</button>
      </div>
    </form>
  );
}

export default function ReviewPanel({ ride, uid, name, people }) {
  const mine = useLive(`reviews:by:${uid}`, () => reviewsByQuery(uid));
  // Drivers review passengers and passengers review the driver (and each other).
  const others = people.filter((p) => p.uid !== uid);
  if (!mine.data || others.length === 0) return null;
  return (
    <section className="card stack">
      <h2>Ratings</h2>
      {others.map((p) => {
        const done = mine.data.find((r) => r.rideId === ride.id && r.revieweeId === p.uid);
        return done
          ? <div key={p.uid} className="row">You rated {p.name} <Stars value={done.rating} /></div>
          : <ReviewForm key={p.uid} ride={ride} uid={uid} name={name} person={p} />;
      })}
    </section>
  );
}
