---
title: Confidence Intervals
description: Visualize confidence interval coverage through repeated sampling
---

## Sampling from a box

```{anywidget} ../../widgets/confidence-intervals/dist/widget.mjs
{
  "population": "box",
  "box": "0, 1, 2, 3, 4",
  "n": 10,
  "se": "true",
  "factor": 2,
  "samples_per_click": 25,
  "seed": 123
}
```

Each click of **Take Sample** draws samples of size n from the box and, from each, an
interval: the sample mean plus or minus a number of SEs. Once the box's average is
shown (a dashed line), bars that cover it are green and bars that miss it are dark
magenta; until then all bars are blue. The summary counts how many cover.

The **SE** menu chooses which standard error each interval uses:

- **True SE**: the SD of the box divided by √n. It is the same for every sample, so
  the fraction that cover is close to what the normal curve predicts: about 68% at 1 SE
  and 95% at 2 SEs, once n is large enough for the normal approximation.
- **Estimated SE**: each sample's own SD (dividing by n − 1) divided by √n. It varies
  from sample to sample; with small samples, the intervals cover less often than the
  normal curve predicts.
- **Bound on SE**: for a box of 0s and 1s, 0.5/√n, which is never smaller than the true
  SE, so the intervals cover at least as often. It is offered whenever the box holds
  only 0s and 1s.

Changing the number of SEs or the SE choice recomputes the intervals from the same
samples. Changing the population, the box or the sample size starts over. Without
replacement, the SEs include the finite population correction √((N − n)/(N − 1)).

**Hide Box** replaces the box with a random one of 10 tickets and hides its contents,
its average and which intervals cover it: take samples and judge where the average
lies, then **Show Box** to check.

## A 0-1 box

```{anywidget} ../../widgets/confidence-intervals/dist/widget.mjs
{
  "population": "0-1 box",
  "box": "1 1 1 0 0 0 0 0 0 0",
  "n": 25,
  "se": "bound",
  "factor": 2,
  "samples_per_click": 25,
  "replace_control": true,
  "seed": 7
}
```

## A normal population, estimated SE

```{anywidget} ../../widgets/confidence-intervals/dist/widget.mjs
{
  "population": "normal",
  "n": 5,
  "se": "estimated",
  "factor": 1.96,
  "samples_per_click": 25,
  "seed": 11
}
```

## Settings

Each setting can be given under its own name or under the name the original SticiGui used, so a textbook page's
`new Stici_Ci('id', {...})` call can pass its parameters unchanged. Numbers and booleans may be given as strings.

| Setting | Original name | Values | Default |
|---|---|---|---|
| `population` | | `"normal"` (mean 0, SD 1), `"uniform"` (on 0 to 1), `"box"`, `"0-1 box"` | `"box"`, or the first source offered |
| `box` | `boxContents` | tickets, as a list or a comma- or space-separated string | `"0,1,2,3,4"` |
| `n` | `sampleSize` | sample size, 2 to 250 | 2 |
| `se` | `useSe` | `"true"`, `"estimated"`, `"bound"` | the first SE choice offered |
| | `useTrueSE` | `true` for the true SE; `false` for the next choice offered | |
| `factor` | `factor` | number of SEs on each side of the sample mean | 1 |
| `confidence` | | instead of `factor`: a level such as 0.95, converted with the normal curve (0.95 → 1.96 SEs) | |
| `samples_per_click` | | samples drawn per click (at most 1000 in all) | 1 |
| `replace` | `replace` | sample from a box with replacement | `true` |
| `replace_control` | `replaceControl` | let the reader change `replace` | `false` |
| `sources` | `sources` | `"all"`, a list, or a comma-separated string of the populations to offer, by value or label | `"all"` |
| `se_choices` | `seChoices` | `"all"`, a list, or a comma-separated string of the SE choices to offer: `"True SE"`, `"Estimated SE"`, `"Bound on SE (0-1 box only)"`, or `"true"`, `"estimated"`, `"bound"` | `"all"` |
| `edit_box` | `editBox` | let the reader edit the box | `true` |
| `show_truth` | `showTruth` | show the box, its average and SD, and the coverage | `true` |
| `toggle_truth` | `toggleTruth` | show the Hide Box / Show Box button | `true` |
| `seed` | | seed for the random numbers | 42 |

Where the original differs:

- The original never used the bound on the SE: a misspelling sent it to the estimated SE. So the textbook's
  conservative intervals, which offer only the bound, covered less often than the text says they should.
- The original offered the bound only when the source was "0-1 Box", so a box of 0s and 1s sampled as a "Box",
  as in the textbook's second example, could not use it.
- The original matched `sources` by substring, so `"0-1 box"` offered "Box" too.
- For the uniform population, the original's true SE was (1/12)/√n rather than √(1/12)/√n.
