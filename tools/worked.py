"""Generate step-by-step worked examples for column addition, subtraction and multiplication
(build guide §3.4, renderer "column"). Every number in a step is calculated, so the working is
always right; the notes are templated, second person, present tense (§7.7).

Step state, all strings right-aligned to the same width W (one character per column, '.' kept):
  rows:     the numbers being worked on (for subtraction, top row shows renamed digits)
  crossed:  list of [row, col] digits shown struck through (subtraction renaming)
  above:    {col: str} small orange digits above the top row (carries or renamed values)
  partials: partial-product rows (2-digit multiplication)
  result:   the answer built so far (blank = ' ')
  focus:    column index being worked on (or null)
"""
from decimal import Decimal

PLACE = {0: "ones", 1: "tens", 2: "hundreds", 3: "thousands", -1: "tenths", -2: "hundredths"}


def n_place(n, place):
    """'1 ten', '3 tens', '1 hundredth'"""
    return f"{n} {place[:-1] if n == 1 and place.endswith('s') else place}"


def _dp(s):
    return len(s.split(".")[1]) if "." in s else 0


def _align(nums):
    """Pad decimals to the same number of places and right-align. Returns (strings, dp, width)."""
    dp = max(_dp(n) for n in nums)
    fixed = []
    for n in nums:
        if dp:
            whole, _, frac = n.partition(".")
            fixed.append(f"{whole}.{frac.ljust(dp, '0')}")
        else:
            fixed.append(n)
    return fixed, dp


def _place_of(width, col, dp):
    """col is index from the left in a string of `width` chars that has a '.' at width-dp-1 (if dp)."""
    pos_from_right = width - 1 - col
    if dp:
        if pos_from_right < dp:
            return PLACE[-(dp - pos_from_right)]
        pos_from_right -= dp + 1
    return PLACE.get(pos_from_right, "thousands")


def _digit_cols(width, dp):
    """Column indexes holding digits, right to left."""
    cols = list(range(width - 1, -1, -1))
    if dp:
        cols.remove(width - 1 - dp)
    return cols


def column_add(nums):
    nums, dp = _align(nums)
    total = sum(Decimal(n) for n in nums)
    ans = f"{total:.{dp}f}" if dp else str(int(total))
    W = max(len(ans), max(len(n) for n in nums))
    rows = [n.rjust(W) for n in nums]
    steps = [dict(rows=rows, above={}, result=" " * W, focus=None,
                  note=f"Set out {' + '.join(nums)} in columns. Line up the {'decimal points' if dp else 'ones'} so each digit sits in its place.")]
    above, result, carry = {}, [" "] * W, 0
    if dp:
        result[W - 1 - dp] = "."
    cols = _digit_cols(W, dp)
    for i, c in enumerate(cols):
        digits = [int(r[c]) for r in rows if r[c].strip() and r[c] != "."]
        if not digits and not carry:
            break
        s = sum(digits) + carry
        place = _place_of(W, c, dp)
        parts = " + ".join(str(d) for d in digits) + (f" + {carry} (carried)" if carry else "")
        write, carry = s % 10, s // 10
        result[c] = str(write)
        if carry:
            nxt = cols[i + 1] if i + 1 < len(cols) else None
            if nxt is not None:
                above = dict(above); above[str(nxt)] = str(carry)
            note = f"Add the {place}: {parts} = {s}. That's {n_place(s // 10, _place_of(W, nxt, dp)) if nxt is not None else s // 10} and {n_place(write, place)}. Write {write} and carry the {carry}."
            if nxt is None:
                result = [str(carry)] + result
        else:
            note = f"Add the {place}: {parts} = {s}. Write {s} in the {place} column."
        steps.append(dict(rows=rows, above=above, result="".join(result).rjust(W), focus=c, note=note))
    steps[-1]["note"] += f" The answer is {ans}."
    return dict(renderer="column", op="+", equation=" + ".join(nums), answer=ans, width=W, steps=steps)


def column_sub(a, b):
    (a, b), dp = _align([a, b])
    ans_d = Decimal(a) - Decimal(b)
    ans = f"{ans_d:.{dp}f}" if dp else str(int(ans_d))
    W = max(len(a), len(b))
    top = list(a.rjust(W)); bot = b.rjust(W)
    cols = _digit_cols(W, dp)
    steps = [dict(rows=["".join(top), bot], above={}, crossed=[], result=" " * W, focus=None,
                  note=f"Set out {a} − {b} in columns. Line up the {'decimal points' if dp else 'ones'}. Start with the smallest place.")]
    vals = {c: int(top[c]) for c in cols if top[c].strip()}
    above, crossed = {}, []
    result = [" "] * W
    if dp:
        result[W - 1 - dp] = "."
    for i, c in enumerate(cols):
        if c not in vals:
            break
        bd = int(bot[c]) if bot[c].strip() else 0
        place = _place_of(W, c, dp)
        if vals[c] < bd:
            # rename: borrow from the next column that has something, renaming zeros on the way
            j = i + 1
            while vals[cols[j]] == 0:
                j += 1
            chain = cols[i + 1:j + 1]
            src = cols[j]
            names = []
            vals[src] -= 1
            crossed = crossed + [[0, src]]; above = dict(above); above[str(src)] = str(vals[src])
            for k in reversed(chain[:-1]):
                vals[k] = 9
                crossed = crossed + [[0, k]]; above[str(k)] = "9"
                names.append(_place_of(W, k, dp))
            vals[c] += 10
            crossed = crossed + [[0, c]]; above[str(c)] = str(vals[c])
            src_place = _place_of(W, src, dp)
            if names:
                note = (f"You can't take {bd} from {vals[c] - 10} {place}, and the next column is 0. "
                        f"Rename {n_place(1, src_place)} as 10 {names[-1]}, "
                        f"then 1 of those as 10 {place}. Now you have {vals[c]} {place}.")
            else:
                note = (f"You can't take {bd} from {vals[c] - 10} {place}. Rename 1 of the {src_place} as 10 {place}. "
                        f"Now you have {vals[c]} {place} and {vals[src]} {src_place}.")
            steps.append(dict(rows=["".join(top), bot], above=above, crossed=crossed, result="".join(result), focus=c, note=note))
        d = vals[c] - bd
        result[c] = str(d)
        steps.append(dict(rows=["".join(top), bot], above=above, crossed=crossed, result="".join(result), focus=c,
                          note=f"Subtract the {place}: {vals[c]} − {bd} = {d}."))
    # tidy leading zeros in the shown answer
    res = "".join(result)
    steps[-1]["result"] = res
    steps[-1]["note"] += f" The answer is {ans}."
    return dict(renderer="column", op="−", equation=f"{a} − {b}", answer=ans, width=W, steps=steps)


def column_mul(a, b):
    """a × b where b is a whole number with 1 or 2 digits; a may be a decimal."""
    da = _dp(a)
    A = int(a.replace(".", ""))
    B = int(b)
    exact = Decimal(a) * Decimal(b)
    ans = f"{exact:.{da}f}" if da else str(int(exact))
    bd = [int(x) for x in reversed(b)]
    W = max(len(ans.replace(".", "")), len(a), len(b) + 1) + 2
    rows = [a.rjust(W), b.rjust(W)]
    steps = [dict(rows=rows, above={}, partials=[], result=" " * W, focus=None,
                  note=(f"Set out {a} × {b} in columns, with {b} underneath. Multiply each digit of {a}, starting with the {'smallest place' if da else 'ones'}." if len(b) == 1 else
                        f"Set out {a} × {b} in columns. " + ("Ignore the decimal point for now and multiply as if it were whole numbers. " if da else "") + f"Start by multiplying every digit on top by the {b[-1]} ones."))]
    a_cols = [c for c in _digit_cols(W, da) if rows[0][c].strip()]
    partials = []
    if len(bd) == 1:
        m, carry, res = bd[0], 0, [" "] * W
        if da:
            res[W - 1 - da] = "."
        for i, c in enumerate(a_cols):
            d = int(rows[0][c]); p = d * m + carry
            note = f"{n_place(d, _place_of(W, c, da))} × {m}" + (f" + {carry} carried" if carry else "") + f" = {p}."
            carry = p // 10
            above = {}
            if i + 1 < len(a_cols):
                res[c] = str(p % 10)
                if carry:
                    note += f" Write {p % 10} and carry {carry}."
                    above = {str(a_cols[i + 1]): str(carry)}
            else:
                txt = str(p)
                for k, ch in enumerate(reversed(txt)):
                    pos = c - k
                    while pos >= 0 and res[pos] == ".":
                        pos -= 1
                    res[pos] = ch
                note += f" Write {p}."
            steps.append(dict(rows=rows, above=above, partials=[], result="".join(res), focus=c, note=note))
        out = "".join(res).strip()
        assert Decimal(out) == exact, (a, b, out, exact)
        steps[-1]["note"] += f" The answer is {ans}."
        return dict(renderer="column", op="×", equation=f"{a} × {b}", answer=ans, width=W, steps=steps)
    for k, m in enumerate(bd):
        line = [" "] * W
        shift = k
        if shift:
            for z in range(shift):
                line[W - 1 - z] = "0"
            pl = {1: "tens", 2: "hundreds"}[shift]
            steps.append(dict(rows=rows, above={}, partials=partials + ["".join(line)], result=" " * W, focus=None,
                              note=f"Now multiply by the {n_place(m, pl)}. Write {'a 0' if shift == 1 else '2 zeros'} on the right first, because you are multiplying by {pl}."))
        carry, above = 0, {}
        digits_a = [int(rows[0][c]) for c in a_cols]
        out_pos = W - 1 - shift
        for i, d in enumerate(digits_a):
            p = d * m + carry
            place = _place_of(W, a_cols[i], da)
            carry_txt = f" + {carry} carried" if carry else ""
            line[out_pos - i] = str(p % 10)
            new_carry = p // 10
            note = f"{n_place(d, place) if not da else d} × {m}{carry_txt} = {p}."
            if new_carry and i + 1 < len(digits_a):
                note += f" Write {p % 10} and carry {new_carry}."
                above = {str(a_cols[i + 1]): str(new_carry)}
            elif new_carry:
                line[out_pos - i - 1] = str(new_carry)
                note += f" Write {p}."
                above = {}
            else:
                above = {}
            carry = new_carry if i + 1 < len(digits_a) else 0
            steps.append(dict(rows=rows, above=above, partials=partials + ["".join(line)], result=" " * W, focus=a_cols[i], note=note))
        partials.append("".join(line))
    if len(bd) == 1:
        val = partials[0].strip()
        res = (val[:-da] + "." + val[-da:]) if da else val
        steps[-1]["note"] += (f" Count {da} decimal place{'s' if da > 1 else ''} in {a}, so put the point back: {res}." if da else f" The answer is {res}.")
        steps[-1]["result"] = res.rjust(W)
        steps[-1]["partials"] = []
    else:
        total = sum(int(p.strip()) for p in partials)
        res = str(total)
        if da:
            res = res[:-da] + "." + res[-da:]
        steps.append(dict(rows=rows, above={}, partials=partials, result=res.rjust(W), focus=None,
                          note=f"Add the partial products: {' + '.join(p.strip() for p in partials)} = {total}."
                               + (f" Count {da} decimal place{'s' if da > 1 else ''} in {a} and put the point back: {res}." if da else f" The answer is {res}.")))
    assert Decimal(res) == exact, (a, b, res, exact)
    return dict(renderer="column", op="×", equation=f"{a} × {b}", answer=ans, width=W, steps=steps)


if __name__ == "__main__":
    import json
    for ex in [column_add(["47", "29"]), column_sub("602", "248"), column_mul("26", "4"), column_mul("35", "12"), column_mul("1.54", "3"), column_add(["1.59", "2.14"])]:
        print(ex["equation"], "=", ex["answer"])
        for s in ex["steps"]:
            print("   ", s.get("rows"), s.get("partials", ""), repr(s["result"]), s.get("above"), "|", s["note"])
