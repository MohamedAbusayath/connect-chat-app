import { useCallback, useEffect, useState } from "react"
import { LoaderCircle, MessageSquare, Star } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import { listShopReviewsRequest, respondToReviewRequest } from "../services/analyticsApi"

export default function SellerReviewsPage() {
  const { authenticatedFetch } = useAuth()
  const [items, setItems] = useState([])
  const [averageRating, setAverageRating] = useState(0)
  const [totalReviews, setTotalReviews] = useState(0)
  const [ratingFilter, setRatingFilter] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [replyDrafts, setReplyDrafts] = useState({})
  const [savingId, setSavingId] = useState("")

  const loadReviews = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await listShopReviewsRequest(authenticatedFetch, { rating: ratingFilter })
      setItems(data.items || [])
      setAverageRating(data.averageRating || 0)
      setTotalReviews(data.totalReviews || 0)
    } catch (err) {
      setError(err.message || "Unable to load reviews")
    } finally {
      setLoading(false)
    }
  }, [authenticatedFetch, ratingFilter])

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  async function handleRespond(reviewId) {
    const text = (replyDrafts[reviewId] || "").trim()
    if (!text) return
    setSavingId(reviewId)
    try {
      await respondToReviewRequest(authenticatedFetch, reviewId, text)
      await loadReviews()
    } catch (err) {
      setError(err.message || "Unable to submit response")
    } finally {
      setSavingId("")
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Customer Reviews</h1>
          <p className="text-xs text-slate-500">Average rating: {averageRating} / 5 ({totalReviews} reviews)</p>
        </div>
        <select value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium">
          <option value="">All Ratings</option>
          <option value="5">5 Stars</option>
          <option value="4">4 Stars</option>
          <option value="3">3 Stars</option>
          <option value="2">2 Stars</option>
          <option value="1">1 Star</option>
        </select>
      </header>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="py-12 flex justify-center text-sm text-slate-500 gap-2">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Loading reviews...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No customer reviews yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((rev) => (
            <div key={rev.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-amber-500">
                  <Star size={15} className="fill-amber-400" />
                  <span className="text-sm font-semibold text-slate-900">{rev.rating} / 5</span>
                </div>
                <span className="text-xs text-slate-400">{new Date(rev.createdAt).toLocaleDateString()}</span>
              </div>
              <p className="text-sm text-slate-700">{rev.comment}</p>
              {rev.sellerResponse?.text ? (
                <div className="rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-900">
                  <p className="font-semibold">Your Response</p>
                  <p className="mt-1">{rev.sellerResponse.text}</p>
                </div>
              ) : (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Write a response..."
                    value={replyDrafts[rev.id] || ""}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={savingId === rev.id}
                    onClick={() => handleRespond(rev.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <MessageSquare size={13} />
                    Reply
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
