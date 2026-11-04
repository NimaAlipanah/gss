// ===================== CERTIFICATE ISSUE PAGE =====================

function CertificateIssuePage() {
  var currentUser = useStore(function (s) { return s.currentUser; });
  var data = useStore(function (s) { return { users: s.users || [], scores: s.scores || [], certificates: s.certificates || [], approvalRequests: s.approvalRequests || [] }; });
  var users = data.users;
  var scores = data.scores;
  var certificates = data.certificates;
  var approvalRequests = data.approvalRequests;

  var managerSchool = String((currentUser && currentUser.school) || '').trim();
  var students = users.filter(function (u) {
    if (u.role !== ROLES.STUDENT) return false;
    var ownSchool = String(u.school || '').trim() === managerSchool;
    var guestHosted = !!u.internshipGuestActive && String(u.internshipHostSchool || '').trim() === managerSchool;
    return ownSchool || guestHosted;
  });

  function getCertApprovalStatus(cert) {
    if (!cert) return null;
    if (cert.approvalRequestId) {
      var ar = approvalRequests.find(function (a) { return a.id === cert.approvalRequestId; });
      return ar;
    }
    return null;
  }

  function handleIssueCertificate(studentId) {
    Actions.issueCertificateWithApproval(studentId, 'crs1', currentUser ? currentUser.id : '');
  }

  function handleRecall(arId) {
    Actions.recallFromLevel(arId, currentUser.id);
  }

  return React.createElement('div', { className: 'space-y-6 fade-in' },
    LegacyModuleReadOnlyBanner({ route: 'certificate-issue', user: currentUser }),
    React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, 'صدور گواهی پایان دوره'),
    React.createElement(Card, { padding: false },
      React.createElement(Table, {
        columns: [
          { key: 'name', label: 'هنرجو' },
          { key: 'major', label: 'رشته' },
          { key: 'grade', label: 'پایه' },
          { key: 'id', label: 'نمره نهایی', render: function (id) {
            var sc = scores.find(function (s) { return s.studentId === id; });
            return sc && (sc.finalScore || (sc.supervisorScore && sc.supervisorScore.calculated))
              ? React.createElement('span', { className: 'font-bold ' + Utils.scoreColor(sc.finalScore || sc.supervisorScore.calculated) },
                (sc.finalScore || (sc.supervisorScore.calculated + (sc.workshopScore ? sc.workshopScore.calculated : 0))).toFixed(1) + '/20')
              : React.createElement('span', { className: 'text-gray-400 text-xs' }, 'ثبت نشده');
          }},
          { key: 'id', label: 'وضعیت گواهی', render: function (id) {
            var cert = certificates.find(function (c) { return c.studentId === id; });
            if (!cert) return React.createElement(Badge, null, 'صادر نشده');
            var ar = getCertApprovalStatus(cert);
            if (ar) {
              var curLevel = ar.levels[ar.currentLevel];
              return React.createElement('div', { className: 'flex items-center gap-2' },
                React.createElement(StatusBadge, { status: ar.status }),
                ar.status === 'in_progress' && curLevel && React.createElement('span', { className: 'text-xs text-gray-500' }, curLevel.label)
              );
            }
            return React.createElement(StatusBadge, { status: cert.stage2Approved ? 'certified' : 'submitted' });
          }},
          { key: 'id', label: 'عملیات', render: function (id) {
            var sc = scores.find(function (s) { return s.studentId === id; });
            var cert = certificates.find(function (c) { return c.studentId === id; });
            var canWriteCert = legacyCanRenderWriteActions('certificate-issue', currentUser);
            if (cert) {
              var ar = getCertApprovalStatus(cert);
              if (canWriteCert && ar && ar.status === 'in_progress' && ar.currentLevel > 0 && !ar.levels[ar.currentLevel].viewedAt) {
                return React.createElement(Btn, {
                  size: 'sm', variant: 'ghost', icon: 'replay',
                  onClick: function () { handleRecall(ar.id); }
                }, 'بازگردانی');
              }
              if (canWriteCert && ar && ar.status === 'returned' && ar.returnTarget === 'creator') {
                return React.createElement(Btn, {
                  size: 'sm', variant: 'primary', icon: 'send',
                  onClick: function () { Actions.resubmitApproval(ar.id, currentUser.id); }
                }, 'ارسال مجدد');
              }
              return React.createElement(Badge, { variant: ar && ar.status === 'approved' ? 'success' : 'primary' },
                ar && ar.status === 'approved' ? 'تایید نهایی' : 'در فرایند تایید'
              );
            }
            if (!sc || !sc.isFinalized) return React.createElement('span', { className: 'text-xs text-gray-400' }, 'نمره نهایی نشده');
            if (!canWriteCert) return React.createElement('span', { className: 'text-xs text-gray-400' }, '—');
            return React.createElement(Btn, {
              size: 'sm', variant: 'success', icon: 'workspace_premium',
              onClick: function () { handleIssueCertificate(id); }
            }, 'صدور گواهی');
          }}
        ],
        data: students
      })
    )
  );
}
