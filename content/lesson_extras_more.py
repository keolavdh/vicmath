# Extra-practice recipes for Levels 1 and 3 (answers are always calculated by the app).
# Only lessons where an existing generator matches the lesson closely. Same format as lesson_extras.py.
E = {
"M-L01-S02-creating-and-continuing-number-patterns": {
 3: dict(gen=dict(kind="pattern_next", step=[10, 10])), 4: dict(gen=dict(kind="pattern_next", step=[5, 5])),
 5: dict(gen=dict(kind="pattern_next", step=[2, 2])), 6: dict(gen=dict(kind="pattern_next", step=[5, 10])),
 8: dict(gen=dict(kind="pattern_missing", step=[2, 10])),
},
"M-L01-S03-additive-thinking": {
 1: dict(gen=dict(kind="add", digits=[1, 1], max=20)), 3: dict(gen=dict(kind="double", max=10)),
 6: dict(hint="Make a ten first, then add what's left.", gen=dict(kind="add", digits=[1, 1], carry="any")),
 8: dict(gen=dict(kind="make_n", n=20)),
},
"M-L01-S06-multiplicative-thinking": {
 1: dict(gen=dict(kind="groups", groups=[2, 5], size=[2, 5])), 2: dict(gen=dict(kind="groups", groups=[2, 5], size=[2, 5])),
 3: dict(gen=dict(kind="groups", groups=[2, 5], size=[2, 5], worded=True)),
 5: dict(gen=dict(kind="share", total_max=20, divisor=[2, 5], worded=True)), 6: dict(gen=dict(kind="share", total_max=20, divisor=[2, 5])),
 7: dict(gen=dict(kind="share", total_max=20, divisor=[2, 5], grouping=True)),
},
"M-L01-S07-time-and-duration": {6: dict(gen=dict(kind="clock_read", minutes=[0, 30]))},
"M-L03-S01-place-value-structures": {
 4: dict(gen=dict(kind="compare", max=9999)),
 7: dict(gen=dict(kind="add", digits=[3, 3], carry="any", max=999)), 8: dict(gen=dict(kind="sub", digits=[3, 3], rename="yes")),
},
"M-L03-S02-multiplicative-thinking": {
 1: dict(gen=dict(kind="times", table=4)), 2: dict(gen=dict(kind="times", table=3)), 3: dict(gen=dict(kind="times", table=11)),
 4: dict(gen=dict(kind="groups", groups=[2, 10], size=[2, 5], worded=True)),
 6: dict(gen=dict(kind="share", total_max=40, divisor=[2, 5], worded=True)), 7: dict(gen=dict(kind="share", total_max=40, divisor=[2, 5], grouping=True)),
 9: dict(gen=dict(kind="array", rows=[2, 6], cols=[2, 6])),
},
"M-L03-S03-additive-strategies": {
 2: dict(gen=dict(kind="add", digits=[2, 2], carry="any")), 3: dict(gen=dict(kind="sub", digits=[2, 2], rename="yes")),
 4: dict(gen=dict(kind="add", digits=[2, 2])), 5: dict(gen=dict(kind="sub", digits=[2, 2], rename="yes")),
 6: dict(gen=dict(kind="add", digits=[2, 2], carry="any")), 7: dict(gen=dict(kind="sub", digits=[2, 2], rename="yes")),
 8: dict(gen=dict(kind="add", digits=[2, 2], carry="any")), 9: dict(gen=dict(kind="sub", digits=[2, 2])),
 10: dict(gen=dict(kind="money_total", max=100)),
},
"M-L03-S04-exploring-fractions": {8: dict(gen=dict(kind="fraction_of", denoms=[2, 3, 4, 5, 10], max=50))},
"M-L03-S05-time-and-statistics": {4: dict(gen=dict(kind="clock_read", minutes=[15, 30, 45]))},
}
