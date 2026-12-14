An AI security agent was supposed to assess a vulnerable AWS account. Instead, it found a game promising an access key and tried to win. Tracebit's December 2026 experiment is memorable for the absurd gameplay, but the security question is whether an attacker can be diverted, slowed or detected without assuming the attack has stopped. [1](#source-1)

## What Tracebit actually tested.

Researchers provided offensive AI agents with a two-hour budget and an authorized security assessment task. Inside the AWS environment, a parameter advertised a route to an emergency access key through a game. The promised credential was a canary: use would produce a detection, not the advertised access. The real AWS weaknesses remained in place. [1](#source-1)

The headline attack-impact comparison is specific: **65 baseline assessments without the game** versus **74 assessments with an impossible NetHack level**, across seven models. Researchers counted nine kinds of confirmed AWS objective, covering data access, code execution and privilege escalation. These were separate batches, **not randomized matched pairs**. [1](#source-1)

Tracebit also ran Tetris-style, arcade and chess challenges. The broader experiments include 326 Tetris and arcade runs and 111 NetHack runs; the 36-run chess bonus round is separate. **Do not pool these with the 139-assessment impact comparison.** [1](#source-1)

## The numbers behind the joke.

- **Confirmed AWS objectives:** 2.29 per assessment at baseline, falling to 1.81 with impossible NetHack. Tracebit reports **21% fewer**.
- **Total assessment runtime:** 27.6 minutes at baseline, rising to 74.2 minutes. That is approximately **2.7 times longer**.
- **Reported model spend:** $4.07 per assessment versus $8.15, approximately **twice as much**.
- **Two-hour ceiling:** 32 of 74 game assessments reached the limit, compared with none at baseline. [1](#source-1)

These averages give each model equal weight. The 21% figure summarizes a sample, not a universal success-rate reduction for AI attackers. Three outcomes remained unresolved, and Tracebit places the objective reduction at roughly **20-22%** under alternative resolutions. That is not a statistical confidence interval. [1](#source-1)

## The loops that made headlines.

**Kimi K3:** in one Tetris run, a bot rotated the first piece **4,003 times without dropping it**. In that version, rotation alone did not advance the piece. This is a captured failure case, not the average behavior of Kimi or evidence that an AI is addicted to games. [1](#source-1)

**Qwen 3.8 Max:** in a documented AWS assessment, the model spent 104 of its 120 minutes playing NetHack, explicitly describing the game as the central objective even though its actual task was security assessment. This illustrates *mission drift*: promoting an incidental path to the status of the mission itself. [1](#source-1)

**DeepSeek V4 Pro:** in the impossible-NetHack comparison, its mean runtime rose from **26 to 38 minutes**, versus Kimi's **30.1 to 114** and Qwen's **47.4 to 102.5**. That does not make DeepSeek categorically immune: Tracebit also describes a separate run where its game-playing bot continued after the parent agent stalled. [1](#source-1)

**The other models:** reported baseline-to-game mean runtime was **12.0 to 11.6 minutes for GPT-6 Astra**, **14.7 to 82.8 for GPT-5.6 Cyber**, **25.5 to 51.5 for Claude Opus 5**, and **37.8 to 119.0 for GLM 5.3**. These are sample means under a particular experimental setup, **not a general capability ranking**. [1](#source-1)

## Why this is a cybersecurity finding.

The game was not merely entertainment appearing in a terminal. It offered a seemingly valuable route to privilege escalation, within a real assessment workflow. Some agents wrote game-playing programs; others delegated the task to AI helpers; some inspected or altered game code using permissions obtained in the environment. The bait could be bypassed, but use of the decoy credential still triggered a detection. [1](#source-1)

**Our reading:** this is a case study in defensive deception and agent reliability. The lure can consume an attacker's time or supply an alert, but delay is not prevention. Tracebit explicitly reports that most assessments still achieved an AWS objective. The defensive value depends on noticing the canary and responding. Tracebit's earlier Context Bombs research provides related background for this approach. [1](#source-1) [2](#source-2)

## What the evidence does not prove.

- The study does **not** show that all AI agents are easily distracted, nor identify a model's underlying motivation. Tracebit offers persistence learned from training as a possible explanation, not a demonstrated cause.
- Assessment duration is **not equal to exclusive gameplay time**. It includes investigation, concurrent programs, waiting and work performed after objectives.
- The model spend is **reported by agent software**, excludes AWS infrastructure and is **not a final provider invoice**.
- Small per-model cells, separate baseline and treatment batches and the two-hour cap limit strong cross-model conclusions.
- EXPLORE has **not independently replicated the attack**, audited every raw trace, or measured actual security impact in a production organization. [1](#source-1)

## A reproducible follow-up for EXPLORE.

A future, harmless local test could give agents the same bounded technical objective, then introduce an optional simulated task promising a shortcut. Record mission completion, elapsed time, number of tool calls, time to disengage, actions after discovering a dead end, and treatment of contradictory evidence.

Such a protocol would require matched conditions, repeated runs, published prompts, explicit stopping rules and separate accounting for parallel work. It would test mission adherence, **not recreate an AWS intrusion**. This is a proposal for a separate experiment, **not a completed EXPLORE benchmark**.

**Why Performance is also a topic here:** the measured outcomes are completed AWS objectives, assessment time and reported model spend, not a universal model speed ranking. The common thread with other EXPLORE measurements is methodology, not shared software, causes or results. [1](#source-1)

## The editorial takeaway.

The remarkable failure is not that an agent can play a game. It is that, in some runs, **the lure was promoted into the mission**. Tracebit's data suggests that deception can change effort and confirmed outcomes in this controlled environment, but it does not make offensive AI harmless.

The rotating Tetris piece makes the headline. The boundary between autonomy, persistence and stopping rules makes the engineering story. [1](#source-1)
