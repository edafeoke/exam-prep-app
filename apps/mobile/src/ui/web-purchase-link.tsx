import * as WebBrowser from 'expo-web-browser';
import { websiteUrl } from '../state/auth';
import { StudyButton } from './study';

/**
 * Store rules decide whether the app may point to buying on the website. In
 * Nigeria neither store allows it, so this stays off unless a build sets
 * EXPO_PUBLIC_EXTERNAL_PURCHASE_LINK=on for a storefront where it's allowed
 * (and the store's required notice and entitlement are in place).
 */
export const externalPurchaseLinkEnabled =
  process.env.EXPO_PUBLIC_EXTERNAL_PURCHASE_LINK === 'on';

export function WebPurchaseLink({ onReturn }: { onReturn: () => void }) {
  if (!externalPurchaseLinkEnabled) return null;
  return (
    <StudyButton
      label="Continue on the website"
      variant="secondary"
      onPress={() =>
        void WebBrowser.openBrowserAsync(`${websiteUrl()}/pay`).then(onReturn)
      }
    />
  );
}
