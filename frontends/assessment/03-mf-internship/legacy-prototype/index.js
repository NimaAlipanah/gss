// Root App Component
function App() {
  console.log(Store.get().test);
  // console.log(Store.get().load);

  window.ClientAppConfig.APP_RAYA_SERVICE_ID = 'internship.medu.ir';


  const currentUser = useStore((s) => s.currentUser);
  const user = currentUser || null;
  var page = user
    ? <AppRouter user={user} />
    : typeof isLegacyDevLoginEnabled === "function" && isLegacyDevLoginEnabled()
      ? <LoginPage />
      : <LegacySsoGateScreen />;

  return (
    <>
      {page}
      {typeof ToastContainer === "function" ? <ToastContainer /> : null}
    </>
  );
}

// Export for module system
export default App;
