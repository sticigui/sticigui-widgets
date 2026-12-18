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
  SE, so the intervals cover at least as often.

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

| Setting | Values | Default |
|---|---|---|
| `population` | `"normal"` (mean 0, SD 1), `"uniform"` (on 0 to 1), `"box"`, `"0-1 box"` | `"box"` |
| `box` | tickets, as a list or a comma- or space-separated string | `"0,1,2,3,4"` |
| `n` | sample size | 30 |
| `se` | `"true"`, `"estimated"`, `"bound"` | `"true"` |
| `factor` | number of SEs on each side of the sample mean | 1 |
| `confidence` | instead of `factor`: a level such as 0.95, converted with the normal curve (0.95 → 1.96 SEs) | |
| `samples_per_click` | samples drawn per click (at most 1000 in all) | 20 |
| `replace` | sample from a box with replacement | `true` |
| `replace_control` | let the reader change `replace` | `false` |
| `sources` | `"all"` or a list of the populations to offer | `"all"` |
| `se_choices` | `"all"` or a list of the SE choices to offer | `"all"` |
| `edit_box` | let the reader edit the box | `true` |
| `show_truth` | show the box, its average and SD, and the coverage | `true` |
| `toggle_truth` | show the Hide Box / Show Box button | `true` |
| `seed` | seed for the random numbers | 42 |
