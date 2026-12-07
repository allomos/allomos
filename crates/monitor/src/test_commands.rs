//! The test command prefixes a monitor may allow in new Antigravity sessions.

use allomos_core::Problem;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TestCommands {
    pub enabled: bool,
    pub commands: String,
}

impl TestCommands {
    pub fn validate(&self) -> Result<(), Problem> {
        if self.enabled {
            self.rules()?;
        }
        Ok(())
    }

    pub(crate) fn rules(&self) -> Result<Vec<String>, Problem> {
        let mut rules = Vec::new();
        for (index, line) in self.commands.lines().enumerate() {
            let line = line.trim();
            if line.is_empty() {
                continue;
            }
            let prefix = line
                .strip_prefix("command(")
                .and_then(|s| s.strip_suffix(')'))
                .unwrap_or(line)
                .split_ascii_whitespace()
                .collect::<Vec<_>>()
                .join(" ");
            // agy interprets regex:, wildcards and shell syntax as more than literal words.
            if prefix.is_empty()
                || prefix.starts_with("regex:")
                || !prefix
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b" _./:=@+-".contains(&b))
            {
                return Err(Problem::BadUsage {
                    detail: format!(
                        "Test commands, line {}: enter a plain command prefix such as cargo test",
                        index + 1
                    ),
                });
            }
            rules.push(format!("command({prefix})"));
        }
        Ok(rules)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_plain_or_wrapped_prefixes_and_ignores_blank_lines() {
        let settings = TestCommands {
            enabled: true,
            commands: " cargo test\r\n\r\ncommand( npm   test )\n./gradlew test".into(),
        };
        assert_eq!(
            settings.rules().unwrap(),
            [
                "command(cargo test)",
                "command(npm test)",
                "command(./gradlew test)"
            ]
        );
    }

    #[test]
    fn keeps_inactive_text_but_rejects_rule_syntax_outside_the_approved_format() {
        for line in [
            "*",
            "command(*)",
            "regex:cargo.*",
            "command(regex:cargo)",
            "cargo test; pwd",
            "cargo test | pwd",
            "command()",
        ] {
            let mut settings = TestCommands {
                enabled: false,
                commands: format!("cargo test\n{line}"),
            };
            assert!(settings.validate().is_ok());
            settings.enabled = true;
            assert!(settings.validate().is_err(), "{line}");
            assert!(settings.rules().is_err(), "{line}");
        }
    }
}
