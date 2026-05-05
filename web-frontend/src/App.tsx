import AppProviders from "@/app/AppProviders";
import AppRouter from "@/routes/router";

const App = () => {
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  );
};

export default App;
