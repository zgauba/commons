# TAP: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: **applied 2026-12-25** at integration, on top of the help-text change (HCR). H1 and H2 were fitted to its newer wording;
the final lines are in `docs/qa/tap-review-2026-12-25.md`, "Integration". As proposed: applied at integration, after the lane holding `commons/help/*` merges and **after migration
`20261225110000` is live**: before that the Help text would be untrue. Find each place by its text, not a line number.

## Help (H1–H3 add sub-bullets and remove nothing; H4 changes one sentence)

| # | File, place | Add after | EN | AR |
|---|---|---|---|---|
| H1 | `commons/help/content-sections.js`, Events › `sign-up`, under "Answer the organizers' questions." / «أجب عن أسئلة المنظّمين.» | "The required ones are marked." / «الإلزامية منها معلّمة.» | "At an event held at homes, neighbours can see what you pick from a list and your yes or no answers." then "An answer you type is seen only by your household and the organizers." | «في الفعاليات التي تقام في المنازل، يرى الجيران ما تختاره من قائمة وإجاباتك بنعم أو لا.» then «الإجابة التي تكتبها بنفسك لا يراها إلا أهل منزلك والمنظّمون.» |
| H2 | `commons/help/content-start.js`, Privacy › `neighbours`, under "Event sign-ups:" / «التسجيل في الفعاليات:» | "Signing your home up shows your home to everyone who looks at that event." / «تسجيل منزلك يُظهر منزلك لكل من يطّلع على الفعالية.» | the same two sentences as H1 | the same two sentences as H1 |
| H3 | `commons/help/content-organizers.js`, `questions`, under "Each question is …" / «كل سؤال هو …» | "It can set the pin's ring colour or icon on the map." / «يمكن أن يحدد لون حلقة الدبوس أو أيقونته على الخريطة.» | "At an event held at homes, neighbours can see {{ed_q_t_enum}} and {{ed_q_t_bool}} answers." then "Only the organizers and the home itself see a {{ed_q_t_text}}." | «في الفعاليات التي تقام في المنازل، يرى الجيران إجابات {{ed_q_t_enum}} و{{ed_q_t_bool}}.» then «أما إجابات {{ed_q_t_text}} فلا يراها إلا المنظّمون وأهل المنزل.» |

For H1 and H3, the text before the added lines ends its array with ` ]]`: move that bracket to the end of the last added line. For H2,
insert the lines between the two existing ones; the bracket stays where it is.

**H4 (a changed line, not an added one).** `commons/help/content-start.js`, Privacy › `organizers`: what the sign-up download
holds leaves out homes that withdrew. "Before" is the text on `docs/hcr-help-review` (`10843a0`); the added words are those of
the organizers' Help and `adm_csv_help` there. Only the quoted sentence changes; the sub-bullet under it stays.

| | Before | After |
|---|---|---|
| EN | "They can download the sign-ups as a file with unit numbers, map locations (not for an event in one place), answers, notes and sign-up times." | "They can download the sign-ups as a file with unit numbers, map locations (not for an event in one place), answers, notes and sign-up times, including homes that withdrew." |
| AR | «يمكنه تنزيل التسجيلات في ملف يحوي أرقام الوحدات ومواقعها (إلا في فعالية تُقام في مكان واحد) والإجابات والملاحظات وأوقات التسجيل.» | «يمكنه تنزيل التسجيلات في ملف يحوي أرقام الوحدات ومواقعها (إلا في فعالية تُقام في مكان واحد) والإجابات والملاحظات وأوقات التسجيل، ومنها المنازل المنسحبة.» |

**H1 and H2 as applied (the final text).** The help-text change (HCR) had already put "Everyone in your community who opens the event can
see your answers" there, so that line was made exact instead of adding a second one beside it. H3 and H4 went in as proposed.

| # | EN | AR |
|---|---|---|
| H1 | "Everyone in your community who opens the event can see what you pick from a list and your yes or no answers." then "An answer you type is seen only by your household and the organizers." | «يرى كل من يفتح الفعالية في مجتمعك ما تختاره من قائمة وإجاباتك بنعم أو لا.» then «الإجابة التي تكتبها بنفسك لا يراها إلا أهل منزلك والمنظّمون.» |
| H2 | "Signing your home up shows your home, what you pick from a list, your yes or no answers and your optional note to everyone in your community who opens that event." then "An answer you type is seen only by your household and the organizers." | «تسجيل منزلك يُظهر منزلك وما تختاره من قائمة وإجاباتك بنعم أو لا وملاحظتك الاختيارية لكل من يفتح الفعالية في مجتمعك.» then «الإجابة التي تكتبها بنفسك لا يراها إلا أهل منزلك والمنظّمون.» |

In both places Help also says, in the same steps, that at an event in one place neighbours see only how many households are coming.

Proof: the Help specs and `strings-parity.spec.js` pass, EN and AR.

## `docs/architecture.md` (at the closeout, once applied)
- Applied migrations: `20261225110000_tap_typed_answers_private`, one new body for `jc_event_get(uuid)`, same signature
  and grants; md5 `8c99c989…` before, `4989ea28…` after. No new table or function.
- SQL suite: **3868 checks** (1869 + 1999) on live after the apply, slice `s76_tap_typed_answers`. Recount if another lane's
  slice lands first.
- Events line: "`jc_event_get` sends neighbours (`entries[].payload`) only answers to `enum` / `bool` questions; a `text`
  answer or an unknown key reaches only the household (`mine`) and the organizers (`jc_admin_entries_list`)."

## `docs/plans/ROADMAP.md`
- Add with the finished pre-launch items: "**TAP, typed answers stay with the household and the organizers**
  (Zeeshan 2026-12-25) · DB · `20261225110000`, `docs/plans/TAP-contract.md`".
- Add as an open item, to fix **before a second section is switched on**: "**Empty For You lines name sections that may be off**
  · app only · found 2026-12-25 (code review of the help-text change). `hv2_fy_empty_m_todo`, `hv2_fy_empty_m_mk` and
  `hv2_fy_empty_m_todo_mk` (`commons/assets/strings/hv2.js`, lines 29–31 EN, 71–73 AR) promise bookings and missing pets
  whether or not those sections are on. Not reachable while only Events is on."
