fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows")
        && std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc")
    {
        // The debug build's Clap command tree can exhaust the MSVC linker's 1 MiB
        // default stack before argument parsing completes. Reserve 8 MiB for both CLI binaries.
        println!("cargo:rustc-link-arg-bins=/STACK:8388608");
    }
}
