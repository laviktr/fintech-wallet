export default function BalanceCard({ balance, currency = "USD", availableBalance }) {
  return (
    <div className="card balance-card">
      <div className="balance-label">Available Balance</div>
      <div className="balance-amount">
        {new Intl.NumberFormat("en-US", {
          style: "currency",
          currency,
        }).format(balance || 0)}
      </div>
      <div className="balance-sub">
        {availableBalance !== undefined && (
          <span>Available: {new Intl.NumberFormat("en-US", { style: "currency", currency }).format(availableBalance)}</span>
        )}
      </div>
    </div>
  );
}