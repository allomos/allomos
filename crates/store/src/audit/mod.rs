//! Cryptographic audit trail, signing, checkpoints, time-stamping, and redaction.
//!
//! Separated from base taskbag persistence (`events`, `loading`, `writing`, `lock`) behind the
//! [`crate::events::EventWriteHook`] boundary so storage and audit mechanisms can evolve and be
//! tested independently (Task-A01-apron711).

pub mod checkpoint;
pub mod redact;
pub mod signing;
pub mod trail;
pub mod tsa;

pub use signing::SigningEventHook;
