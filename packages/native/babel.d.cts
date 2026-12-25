declare namespace autoskelBabelPlugin {
  interface Options {
    /**
     * Packages with components that write text themselves, such as `react-native-paper`. Text and
     * images inside of them then also become bones. Only for packages that ship their source code.
     */
    packages?: string[];
  }
}

/** Babel plugin that compiles the JSX of your app with autoskel's JSX runtime. */
declare function autoskelBabelPlugin(api?: unknown, options?: autoskelBabelPlugin.Options): object;
export = autoskelBabelPlugin;
