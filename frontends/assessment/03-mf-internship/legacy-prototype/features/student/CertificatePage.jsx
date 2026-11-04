// ===================== CERTIFICATE PAGE =====================

function CertificatePage({ user }) {
  var certificates =
    useStore(function (s) {
      return s.certificates;
    }) || [];
  var approvalRequests =
    useStore(function (s) {
      return s.approvalRequests;
    }) || [];
  var myCert = certificates.find(function (c) {
    return c.studentId === user.id;
  });

  if (!myCert)
    return (
      <div className="max-w-lg mx-auto fade-in">
        <EmptyState
          icon="workspace_premium"
          title="گواهی صادر نشده"
          description="پس از اتمام دوره و تایید مدیر هنرستان و کارشناسان، گواهی برای دانلود آماده خواهد شد."
        />
      </div>
    );

  var ar = myCert.approvalRequestId
    ? approvalRequests.find(function (a) {
        return a.id === myCert.approvalRequestId;
      })
    : null;
  var isFullyApproved = ar ? ar.status === "approved" : myCert.stage2Approved;

  return (
    <div className="max-w-2xl mx-auto fade-in space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">گواهی پایان دوره</h1>
      <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 rounded-2xl p-8 text-white text-center relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              "repeating-linear-gradient(45deg,white 0,white 1px,transparent 0,transparent 50%)",
            backgroundSize: "20px 20px",
          }}
        />
        <div className="relative">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl">
                workspace_premium
              </span>
            </div>
          </div>
          <div className="text-xs font-medium opacity-75 mb-1">
            وزارت آموزش و پرورش
          </div>
          <div className="text-xs font-medium opacity-75 mb-4">
            سازمان آموزش فنی و حرفه‌ای
          </div>
          <h2 className="text-2xl font-bold mb-1">گواهی پایان دوره کارآموزی</h2>
          <p className="opacity-90 text-sm mb-6">
            این گواهی به موجب اتمام موفقیت‌آمیز دوره کارآموزی صادر می‌گردد
          </p>
          <h3 className="text-2xl font-bold mb-4">{myCert.studentName}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-6">
            {[
              { label: "کد ملی", value: myCert.nationalId },
              { label: "رشته", value: myCert.major },
              { label: "پایه", value: myCert.grade },
              {
                label: "نمره",
                value: myCert.scoreNumeric
                  ? myCert.scoreNumeric.toFixed(1) + "/20"
                  : "-",
              },
            ].map(function (item) {
              return (
                <div key={item.label} className="bg-white/15 rounded-xl p-3">
                  <div className="text-xs opacity-70 mb-0.5">{item.label}</div>
                  <div className="font-bold">{item.value || "-"}</div>
                </div>
              );
            })}
          </div>
          <div className="bg-white/15 rounded-xl p-3 mb-4">
            <div className="text-xs opacity-70 mb-0.5">کد رهگیری</div>
            <div className="font-mono font-bold tracking-widest">
              {myCert.trackingCode}
            </div>
          </div>
          <div className="flex items-center justify-center gap-2 text-xs opacity-70">
            <span className="material-symbols-outlined text-sm">
              {isFullyApproved ? "verified" : "pending"}
            </span>
            {isFullyApproved ? "تایید نهایی شده" : "در انتظار تایید"}
          </div>
        </div>
      </div>
      {ar && (
        <Card title="وضعیت تایید گواهی">
          <ApprovalTimeline request={ar} />
        </Card>
      )}
      {isFullyApproved && (
        <Btn className="w-full" size="lg" icon="download">
          دانلود گواهی PDF
        </Btn>
      )}
    </div>
  );
}
