import {
  KeyboardAwareScrollView,
  KeyboardAwareScrollViewProps,
} from "react-native-keyboard-controller";
import { Platform, ScrollView, ScrollViewProps } from "react-native";

type Props = KeyboardAwareScrollViewProps & ScrollViewProps;

export function KeyboardAwareScrollViewCompat({
  children,
  keyboardShouldPersistTaps = "handled",
  // "layout": the default "insets" mode wraps the ScrollView in a flexGrow view on Android. In a
  // bottom sheet (overlay justifyContent: flex-end + maxHeight) that wrapper filled the overlay,
  // pinned the sheet to the top and left a dimmed band below it.
  mode = "layout",
  ...props
}: Props) {
  if (Platform.OS === "web") {
    return (
      <ScrollView keyboardShouldPersistTaps={keyboardShouldPersistTaps} {...props}>
        {children}
      </ScrollView>
    );
  }
  return (
    <KeyboardAwareScrollView
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      mode={mode}
      {...props}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}
