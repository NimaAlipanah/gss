// ===================== LOCATION VERIFICATION PAGE =====================
// Supervisor verifies internship locations in person

function LocationVerificationPage({ user }) {
  var locations =
    useStore(function (s) {
      return s.locations;
    }) || [];
  var classes =
    useStore(function (s) {
      return s.classes;
    }) || [];
  var users =
    useStore(function (s) {
      return s.users;
    }) || [];

  var fa = typeof Formatters !== "undefined" && Formatters.toPersianDigits
    ? Formatters.toPersianDigits
    : function (value) { return value; };

  var _useState = React.useState(null);
  var verifyingId = _useState[0];
  var setVerifyingId = _useState[1];

  var _useState2 = React.useState("");
  var correctionNote = _useState2[0];
  var setCorrectionNote = _useState2[1];

  // Find students in supervisor's classes (for in-person verification of approved locations)
  var myClasses = classes.filter(function (c) {
    return String(c.supervisorId || "") === String(user.id) || String(c.workshopExpertId || "") === String(user.id);
  });
  var myStudentIds = [];
  myClasses.forEach(function (c) {
    (c.studentIds || []).forEach(function (sid) {
      if (!myStudentIds.includes(sid)) myStudentIds.push(sid);
    });
  });

  // Get locations for my students
  var studentLocations = locations.filter(function (loc) {
    return myStudentIds.includes(loc.studentId) && loc.status === "approved";
  });

  function handleVerify(locId) {
    Actions.verifyLocation(locId, user.id, true, "");
    setVerifyingId(null);
  }

  function handleRequestCorrection(locId) {
    if (!correctionNote.trim()) {
      Actions.showToast("لطفا توضیحات اصلاح را وارد کنید", "error");
      return;
    }
    Actions.verifyLocation(locId, user.id, false, correctionNote);
    setVerifyingId(null);
    setCorrectionNote("");
  }

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">تایید محل کارآموزی</h1>
        <p className="text-gray-500 text-sm mt-1">
          بازدید حضوری از محل‌های کارآموزی هنرجویان و ثبت تایید یا درخواست اصلاح
        </p>
      </div>

      {studentLocations.length > 0 ? (
        <div className="space-y-4">
          {studentLocations.map(function (loc) {
            var student = users.find(function (u) {
              return u.id === loc.studentId;
            });
            var isVerifying = verifyingId === loc.id;

            return (
              <Card key={loc.id}>
                <div className="space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {loc.orgName}
                      </h3>
                      <p className="text-xs text-gray-500">
                        {"هنرجو: " + (student ? student.name : loc.studentName)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {loc.verified === true && (
                        <Badge variant="success">تایید شده</Badge>
                      )}
                      {loc.verified === false && loc.correctionNote && (
                        <Badge variant="warning">درخواست اصلاح</Badge>
                      )}
                      {!loc.verified &&
                        !loc.correctionNote &&
                        !loc.verifiedBy && (
                          <Badge variant="default">بازدید نشده</Badge>
                        )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                    <div>
                      <p className="text-xs text-gray-500">نوع ارگان</p>
                      <p className="font-medium">
                        {loc.orgType === "private" ? "خصوصی" : "دولتی"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">شماره تماس</p>
                      <p className="font-medium">{fa(loc.orgPhone || "—")}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">سرپرست</p>
                      <p className="font-medium">{loc.guardianName}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">منطقه</p>
                      <p className="font-medium">{loc.region}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">آدرس</p>
                    <p className="text-sm text-gray-700">{loc.orgAddress}</p>
                  </div>
                  {loc.assignedByManager && (
                    <div className="flex items-center gap-1 text-xs text-blue-600">
                      <MIcon icon="info" className="text-sm" />
                      تعیین شده توسط مدیر
                    </div>
                  )}
                  {isVerifying && (
                    <div className="bg-gray-50 rounded-lg p-3 space-y-3 border">
                      <p className="text-sm font-semibold text-gray-700">
                        ثبت نتیجه بازدید
                      </p>
                      <textarea
                        value={correctionNote}
                        onChange={function (e) {
                          setCorrectionNote(e.target.value);
                        }}
                        placeholder="در صورت وجود مغایرت، توضیحات لازم را وارد کنید..."
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 outline-none"
                        rows={3}
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={function () {
                            setVerifyingId(null);
                            setCorrectionNote("");
                          }}
                          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
                        >
                          انصراف
                        </button>
                        <button
                          onClick={function () {
                            handleRequestCorrection(loc.id);
                          }}
                          className="px-3 py-1.5 text-sm text-white bg-orange-500 hover:bg-orange-600 rounded-lg transition-colors"
                        >
                          درخواست اصلاح
                        </button>
                        <button
                          onClick={function () {
                            handleVerify(loc.id);
                          }}
                          className="px-3 py-1.5 text-sm text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                        >
                          تایید محل
                        </button>
                      </div>
                    </div>
                  )}
                  {!isVerifying && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={function () {
                          setVerifyingId(loc.id);
                          setCorrectionNote("");
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                      >
                        <MIcon icon="fact_check" className="text-base" />
                        ثبت بازدید
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon="location_on"
          title="محلی برای بازدید وجود ندارد"
          description="محل‌های کارآموزی تایید‌شده هنرجویان کلاس‌های شما اینجا نمایش داده می‌شود."
        />
      )}
    </div>
  );
}
