export default function AdminNotifications(props) {
  const { unreadNotificationCount, markAllAdminNotificationsRead, loadingNotifications, clearReadAdminNotifications, notificationFilter, notificationPagination, loadAdminNotifications, savingNotificationPreference, notificationPreferences, saveNotificationPreference, notificationDeliveryHealth, retryFailedNotificationDeliveries, retryingNotifications, changeNotificationFilter, adminNotifications, markAdminNotificationRead, openGroundingReport, loadingSelectedReport, notificationPage, changeNotificationPage } = props;
  return (
      <section className="rounded-2xl border border-border bg-card/90 shadow-sm p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-foreground">Admin notifications</h2><span aria-live="polite" aria-label={`${unreadNotificationCount} unread notifications`} className="inline-flex min-w-6 items-center justify-center rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-bold text-primary">{unreadNotificationCount}</span><p className="w-full mt-1 text-xs text-muted-foreground">In-app alerts for completed scheduled grounding reports. Automatically refreshes every 30 seconds.</p></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={markAllAdminNotificationsRead} disabled={loadingNotifications || unreadNotificationCount === 0} className="rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-40">Mark all as read</button>
            <button type="button" onClick={clearReadAdminNotifications} disabled={loadingNotifications || notificationFilter === "unread" || notificationPagination.total === 0} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-40">Clear read</button>
            <button type="button" onClick={loadAdminNotifications} disabled={loadingNotifications} className="rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50">{loadingNotifications ? "Loading..." : "Refresh notifications"}</button>
          </div>
        </div>
        <div className="mt-4 rounded-xl border border-border p-3">
          <h3 className="text-sm font-semibold text-foreground">Notification preferences</h3>
          <p className="mt-1 text-xs text-muted-foreground">Choose which in-app notification types you want. Muting pauses notifications for 24 hours.</p>
          <div className="mt-3 space-y-3">
            {notificationPreferences.map((preference) => (
              <div key={preference.notificationType} className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="text-sm font-medium text-foreground">{preference.label}</p><p className="text-xs text-muted-foreground">{preference.mutedUntil ? "Muted until " + new Date(preference.mutedUntil).toLocaleString() : preference.enabled ? "Notifications enabled" : "Notifications disabled"}</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={preference.enabled} disabled={savingNotificationPreference} onChange={(event) => saveNotificationPreference(preference.notificationType, event.target.checked, null)} /> Enabled</label>
                  <button type="button" disabled={savingNotificationPreference || !preference.enabled || Boolean(preference.mutedUntil)} onClick={() => saveNotificationPreference(preference.notificationType, true, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString())} className="rounded-xl border border-border px-2.5 py-1 text-xs font-semibold text-foreground disabled:opacity-40">Mute 24h</button>
                  {preference.mutedUntil && <button type="button" disabled={savingNotificationPreference} onClick={() => saveNotificationPreference(preference.notificationType, preference.enabled, null)} className="rounded-lg border border-indigo-300 px-2.5 py-1 text-xs font-semibold text-primary disabled:opacity-40">Unmute</button>}
                </div>
              </div>
            ))}
            {notificationPreferences.length === 0 && <p className="text-xs text-muted-foreground">Loading notification preferences...</p>}
          </div>
        </div>
        <div className="mt-4 rounded-xl border border-border bg-muted p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span>Pending: <strong>{notificationDeliveryHealth.counts?.pending || 0}</strong></span>
              <span>Delivered: <strong>{notificationDeliveryHealth.counts?.delivered || 0}</strong></span>
              <span>Failed: <strong className="text-rose-700">{notificationDeliveryHealth.counts?.failed || 0}</strong></span>
              <span>Suppressed: <strong>{notificationDeliveryHealth.counts?.suppressed || 0}</strong></span>
            </div>
            <button type="button" onClick={retryFailedNotificationDeliveries} disabled={retryingNotifications || !(notificationDeliveryHealth.counts?.failed > 0)} className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-40">{retryingNotifications ? "Queuing..." : "Retry failed deliveries"}</button>
          </div>
          {(notificationDeliveryHealth.failedItems || []).length > 0 && <ul className="mt-3 space-y-1 border-t border-border pt-2">{notificationDeliveryHealth.failedItems.map((item) => <li key={item.id} className="text-xs text-muted-foreground">{item.notification_type} · {item.attempts} attempt(s) · {item.last_error || "Delivery failed"}</li>)}</ul>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Filter notifications">
          {[["all", "All"], ["unread", "Unread"], ["read", "Read"]].map(([filter, label]) => <button key={filter} type="button" onClick={() => changeNotificationFilter(filter)} aria-pressed={notificationFilter === filter} className={"rounded-lg border px-3 py-1.5 text-xs font-semibold " + (notificationFilter === filter ? "border-indigo-300 bg-primary/10 text-primary" : "border-border text-muted-foreground")}>{label}{filter === "unread" ? " (" + unreadNotificationCount + ")" : ""}</button>)}
          <span className="ml-auto text-xs text-muted-foreground">{notificationPagination.total} notification(s)</span>
        </div>
        {adminNotifications.length > 0 ? <div className="mt-3 space-y-2">{adminNotifications.map((notification) => <article key={notification.id} className={"rounded-lg border p-3 " + (notification.isRead ? "border-border bg-card" : "border-primary/25 bg-primary/10/40")}>
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-foreground">{notification.title}</p><p className="mt-1 text-xs text-muted-foreground">{notification.message}</p><p className="mt-1 text-xs text-muted-foreground">{notification.createdAt}</p></div>
          {!notification.isRead && <button type="button" onClick={() => markAdminNotificationRead(notification.id)} className="rounded-xl border border-border px-2.5 py-1 text-xs font-semibold text-foreground">Mark as read</button>}</div>
          {notification.metadata?.scheduleId && notification.metadata?.reportRunId && <div className="mt-2 flex flex-wrap items-center gap-2"><p className="text-xs text-muted-foreground">Schedule #{notification.metadata.scheduleId} · Report #{notification.metadata.reportRunId}</p><button type="button" onClick={() => openGroundingReport(notification.metadata.scheduleId, notification.metadata.reportRunId)} disabled={loadingSelectedReport} className="rounded-lg border border-indigo-300 px-2.5 py-1 text-xs font-semibold text-primary disabled:opacity-50">{loadingSelectedReport ? "Opening..." : "Open report"}</button></div>}
        </article>)}</div> : <p className="mt-3 text-xs text-muted-foreground">{notificationFilter === "all" ? "No notifications yet." : "No " + notificationFilter + " notifications."}</p>}
        {notificationPagination.totalPages > 1 && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3"><p className="text-xs text-muted-foreground">Page {notificationPagination.page} of {notificationPagination.totalPages}</p><div className="flex gap-2"><button type="button" onClick={() => changeNotificationPage(notificationPage - 1)} disabled={notificationPage <= 1 || loadingNotifications} className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold disabled:opacity-40">Previous</button><button type="button" onClick={() => changeNotificationPage(notificationPage + 1)} disabled={notificationPage >= notificationPagination.totalPages || loadingNotifications} className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold disabled:opacity-40">Next</button></div></div>}
      </section>
  );
}
