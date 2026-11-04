// ===================== CERTIFICATE APPROVE PAGE =====================

function CertificateApprovePage() {
  var workflow =
    typeof ApprovalWorkflow !== "undefined" && ApprovalWorkflow
      ? ApprovalWorkflow
      : {
          INBOX_STATUSES: ["pending", "viewed"],
          findById: function (approvalRequests, requestId) {
            return (Array.isArray(approvalRequests) ? approvalRequests : []).find(function (ar) {
              return String(ar && ar.id) === String(requestId);
            }) || null;
          },
          getCurrentLevel: function (request) {
            if (!request || !Array.isArray(request.levels)) return null;
            var idx = Number(request.currentLevel);
            if (Number.isInteger(idx) && idx >= 0 && idx < request.levels.length) return request.levels[idx] || null;
            return request.levels[0] || null;
          },
          isMyTurn: function (request, userId, inboxStatuses) {
            var current = this.getCurrentLevel(request);
            var statuses = Array.isArray(inboxStatuses) ? inboxStatuses : this.INBOX_STATUSES;
            return !!current &&
              String(current.userId || "") === String(userId || "") &&
              statuses.indexOf(String(current.status || "")) >= 0;
          },
          shouldMarkViewed: function (request, userId, inboxStatuses) {
            var current = this.getCurrentLevel(request);
            var statuses = Array.isArray(inboxStatuses) ? inboxStatuses : this.INBOX_STATUSES;
            return !!current &&
              String(current.userId || "") === String(userId || "") &&
              statuses.indexOf(String(current.status || "")) >= 0 &&
              !current.viewedAt;
          },
          filterForUser: function (approvalRequests, options) {
            var opts = options || {};
            var userId = String(opts.userId || "");
            var type = String(opts.type || "");
            var excluded = Array.isArray(opts.excludedStatuses) ? opts.excludedStatuses : [];
            return (Array.isArray(approvalRequests) ? approvalRequests : []).filter(function (ar) {
              if (!ar) return false;
              if (type && String(ar.type || "") !== type) return false;
              if (excluded.indexOf(String(ar.status || "")) >= 0) return false;
              return (Array.isArray(ar.levels) ? ar.levels : []).some(function (l) {
                return String(l && l.userId || "") === userId;
              });
            });
          },
          splitInboxOutbox: function (approvalRequests, userId, inboxStatuses) {
            var self = this;
            var inbox = [];
            var outbox = [];
            (Array.isArray(approvalRequests) ? approvalRequests : []).forEach(function (ar) {
              if (self.isMyTurn(ar, userId, inboxStatuses)) inbox.push(ar);
              else outbox.push(ar);
            });
            return { inbox: inbox, outbox: outbox };
          },
        };

  var currentUser = useStore(function (s) {
    return s.currentUser;
  });
  var users = useStore(function (s) {
    return s.users || [];
  });
  var certificates =
    useStore(function (s) {
      return s.certificates;
    }) || [];
  var approvalRequests =
    useStore(function (s) {
      return s.approvalRequests;
    }) || [];
  var _useTab = React.useState("inbox");
  var activeTab = _useTab[0];
  var setActiveTab = _useTab[1];

  var _useState = React.useState(null);
  var selectedCertId = _useState[0];
  var setSelectedCertId = _useState[1];

  // Check SLA on mount
  React.useEffect(function () {
    Actions.checkSlaWarnings();
  }, []);

  var scopedStudentIds = React.useMemo(
    function () {
      if (!currentUser) return new Set();
      if (currentUser.role === ROLES.HQ) {
        return new Set(
          users
            .filter(function (u) {
              return u.role === ROLES.STUDENT;
            })
            .map(function (u) {
              return String(u.id);
            }),
        );
      }
      if (currentUser.role === ROLES.PROVINCE_EXPERT) {
        return new Set(
          users
            .filter(function (u) {
              return (
                u.role === ROLES.STUDENT &&
                String(u.province || "").trim() ===
                  String(currentUser.province || "").trim()
              );
            })
            .map(function (u) {
              return String(u.id);
            }),
        );
      }
      return new Set(
        users
          .filter(function (u) {
            return (
              u.role === ROLES.STUDENT &&
              String(u.province || "").trim() ===
                String(currentUser.province || "").trim() &&
              String(u.region || "").trim() ===
                String(currentUser.region || "").trim()
            );
          })
          .map(function (u) {
            return String(u.id);
          }),
      );
    },
    [users, currentUser],
  );

  function isCertificateInScope(cert) {
    if (!cert) return false;
    if (scopedStudentIds.has(String(cert.studentId))) return true;
    if (!currentUser) return false;
    if (currentUser.role === ROLES.HQ) return true;
    if (currentUser.role === ROLES.PROVINCE_EXPERT) {
      return (
        String(cert.province || "").trim() ===
        String(currentUser.province || "").trim()
      );
    }
    return (
      String(cert.province || "").trim() ===
        String(currentUser.province || "").trim() &&
      String(cert.region || "").trim() ===
        String(currentUser.region || "").trim()
    );
  }

  // Find certificate approval requests where current user is involved
  var myCertApprovals = workflow.filterForUser(approvalRequests, {
    type: "certificate",
    userId: currentUser && currentUser.id,
    excludedStatuses: ["cancelled"],
    historyStatuses: [],
  }).filter(function (ar) {
    var relatedCert = certificates.find(function (c) {
      return c.id === ar.entityId;
    });
    return isCertificateInScope(relatedCert);
  });

  // Also show certificates with old format (no approval request) for backward compatibility
  var oldFormatCerts = certificates.filter(function (c) {
    return !c.approvalRequestId && !c.stage2Approved && isCertificateInScope(c);
  });
  var _split = workflow.splitInboxOutbox(
    myCertApprovals,
    currentUser && currentUser.id,
    workflow.INBOX_STATUSES,
  );
  var inboxApprovals = _split.inbox;
  var outboxApprovals = _split.outbox;
  var visibleApprovals =
    activeTab === "inbox" ? inboxApprovals : outboxApprovals;

  function handleSelect(arId) {
    setSelectedCertId(arId);
    var ar = workflow.findById(approvalRequests, arId);
    if (
      workflow.shouldMarkViewed(
        ar,
        currentUser && currentUser.id,
        workflow.INBOX_STATUSES,
      )
    ) {
      Actions.markApprovalViewed(arId, currentUser.id);
    }
  }

  function handleActionComplete(action) {
    // If final approval at HQ level, also mark certificate
    var ar = workflow.findById(approvalRequests, selectedCertId);
    if (ar && action === "approve") {
      var storeState = Store.get() || {};
      var latestRequests = storeState.approvalRequests || [];
      var updatedAr = workflow.findById(latestRequests, selectedCertId);
      if (updatedAr && updatedAr.status === "approved") {
        var certUpdated = certificates.map(function (c) {
          return c.id === updatedAr.entityId
            ? Object.assign({}, c, { stage2Approved: true })
            : c;
        });
        Store.update(function () {
          return { certificates: certUpdated };
        });
        Store.persist("certificates", "update", certUpdated);
      }
    }
    setSelectedCertId(null);
  }

  // Detail view
  if (selectedCertId) {
    var ar = workflow.findById(approvalRequests, selectedCertId);
    if (!ar) {
      setSelectedCertId(null);
      return null;
    }
    var cert = certificates.find(function (c) {
      return c.id === ar.entityId;
    });
    var currentLevelData = workflow.getCurrentLevel(ar);

    return (
      <div className="space-y-6 fade-in">
        <button
          onClick={function () {
            setSelectedCertId(null);
          }}
          className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
        >
          <MIcon icon="arrow_forward" className="text-base" />
          بازگشت به لیست
        </button>
        {cert && (
          <Card title="بررسی گواهی">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-gray-500">هنرجو</p>
                <p className="text-sm font-medium">{cert.studentName}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">کد ملی</p>
                <p className="text-sm font-medium">{cert.nationalId}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">رشته</p>
                <p className="text-sm font-medium">{cert.major}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">نمره نهایی</p>
                <p
                  className={
                    "text-sm font-bold " + Utils.scoreColor(cert.scoreNumeric)
                  }
                >
                  {cert.scoreNumeric
                    ? cert.scoreNumeric.toFixed(1) + "/20"
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">کد رهگیری</p>
                <p className="text-sm font-mono">{cert.trackingCode}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">تاریخ صدور</p>
                <p className="text-sm">{cert.issueDate}</p>
              </div>
            </div>
          </Card>
        )}
        <Card title="مراحل تایید">
          <ApprovalTimeline request={ar} />
          {ar.status === "in_progress" && currentLevelData && (
            <div className="mt-3">
              <SlaTimer
                assignedAt={currentLevelData.assignedAt}
                slaHours={SLA_HOURS.certificate}
              />
            </div>
          )}
        </Card>
        <Card title="اقدامات">
          <ApprovalActions
            requestId={ar.id}
            request={ar}
            currentUserId={currentUser.id}
            onActionComplete={handleActionComplete}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      <LegacyModuleReadOnlyBanner route="certificate-approve" user={currentUser} />
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-gray-900">تأیید گواهی‌ها</h1>
        <p className="text-sm text-slate-500">
          {String(inboxApprovals.length) +
            " در ورودی / " +
            String(outboxApprovals.length) +
            " در خروجی"}
        </p>
      </div>
      <div className="flex gap-2 flex-wrap">
        {[
          { key: "inbox", label: "صندوق ورودی", count: inboxApprovals.length },
          {
            key: "outbox",
            label: "صندوق خروجی",
            count: outboxApprovals.length,
          },
        ].map(function (tab) {
          return (
            <button
              key={tab.key}
              onClick={function () {
                setActiveTab(tab.key);
              }}
              className={
                "px-4 py-1.5 rounded-full text-sm font-medium border transition-all " +
                (activeTab === tab.key
                  ? "bg-blue-600 text-white border-blue-600"
                  : "border-gray-300 text-gray-600 hover:border-blue-300")
              }
            >
              {tab.label + " (" + tab.count + ")"}
            </button>
          );
        })}
      </div>
      {visibleApprovals.length > 0 && (
        <Card
          title={
            activeTab === "inbox"
              ? "گواهی‌های نیازمند اقدام"
              : "گواهی‌های اقدام‌شده"
          }
        >
          <div className="space-y-3">
            {visibleApprovals.map(function (ar) {
              var cert = certificates.find(function (c) {
                return c.id === ar.entityId;
              });
              if (!cert) return null;
              var curLevel = workflow.getCurrentLevel(ar);
              var isMyTurn = workflow.isMyTurn(
                ar,
                currentUser && currentUser.id,
                workflow.INBOX_STATUSES,
              );
              return (
                <div
                  key={ar.id}
                  onClick={function () {
                    handleSelect(ar.id);
                  }}
                  className={
                    "p-4 border rounded-lg hover:shadow-md cursor-pointer transition-all " +
                    (isMyTurn
                      ? "border-blue-300 bg-blue-50/30"
                      : "border-gray-200")
                  }
                >
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium">
                        {cert.studentName}
                      </span>
                      <StatusBadge status={ar.status} />
                      {isMyTurn && <Badge variant="primary">نوبت شما</Badge>}
                    </div>
                    <span className="font-mono text-xs text-gray-500">
                      {cert.trackingCode}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span>{"رشته: " + cert.major}</span>
                    <span>
                      {"نمره: " +
                        (cert.scoreNumeric
                          ? cert.scoreNumeric.toFixed(1)
                          : "—")}
                    </span>
                    <span>{"صدور: " + cert.issueDate}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
      {activeTab === "inbox" && oldFormatCerts.length > 0 && (
        <Card title="گواهی‌های قدیمی" padding={false}>
          <Table
            columns={[
              { key: "studentName", label: "هنرجو" },
              { key: "nationalId", label: "کد ملی" },
              { key: "major", label: "رشته" },
              {
                key: "scoreNumeric",
                label: "نمره",
                render: function (v) {
                  return v ? (
                    <span className={"font-bold " + Utils.scoreColor(v)}>
                      {v.toFixed(1) + "/20"}
                    </span>
                  ) : (
                    "—"
                  );
                },
              },
              {
                key: "trackingCode",
                label: "کد رهگیری",
                render: function (v) {
                  return (
                    <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">
                      {v}
                    </span>
                  );
                },
              },
              {
                key: "id",
                label: "عملیات",
                render: function (id, row) {
                  return !row.stage2Approved && legacyCanRenderWriteActions("certificate-approve", currentUser) ? (
                    <Btn
                      size="sm"
                      variant="success"
                      icon="verified"
                      onClick={function () {
                        Actions.approveCertificate(id);
                      }}
                    >
                      تأیید نهایی
                    </Btn>
                  ) : (
                    <span className="text-xs text-gray-400">تأیید شده</span>
                  );
                },
              },
            ]}
            data={oldFormatCerts}
            emptyMessage="گواهی‌ای برای تأیید وجود ندارد"
          />
        </Card>
      )}
      {visibleApprovals.length === 0 &&
        !(activeTab === "inbox" && oldFormatCerts.length > 0) && (
          <EmptyState
            icon="workspace_premium"
            title={
              activeTab === "inbox"
                ? "گواهی‌ای در صندوق ورودی وجود ندارد"
                : "گواهی‌ای در صندوق خروجی وجود ندارد"
            }
            description={
              activeTab === "inbox"
                ? "گواهی‌های صادر‌شده توسط مدیران تا زمان اقدام شما اینجا نمایش داده می‌شود."
                : "گواهی‌های بررسی‌شده و تکمیل‌شده اینجا نمایش داده می‌شود."
            }
          />
        )}
    </div>
  );
}
