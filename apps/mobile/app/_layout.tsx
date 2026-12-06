import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { Component, type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { migrateLocalDatabase } from '../src/data/database';
import { Bootstrap } from '../src/state/bootstrap';
import { store } from '../src/state/session';
import { Action, Page, PageText } from '../src/ui/page';
import { appName } from '../src/brand';

void SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: false } },
});

class DatabaseBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    void SplashScreen.hideAsync().catch(() => {});
  }
  render() {
    if (this.state.failed) {
      return (
        <Page title={appName}>
          <PageText>SQLite could not be opened.</PageText>
          <Action
            label="Retry"
            onPress={() => this.setState({ failed: false })}
          />
        </Page>
      );
    }
    return this.props.children;
  }
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <DatabaseBoundary>
            <SQLiteProvider
              databaseName="exam-prep.db"
              onInit={migrateLocalDatabase}
            >
              <Bootstrap />
            </SQLiteProvider>
          </DatabaseBoundary>
        </QueryClientProvider>
      </Provider>
    </SafeAreaProvider>
  );
}
