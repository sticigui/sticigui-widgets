---
title: Histogram
description: Histograms of data, the binomial distribution or given counts, with areas and the normal curve
---

## Histograms of data

```{anywidget} ../../widgets/histogram/dist/widget.mjs
{
  "data": {
    "cities": "https://sticigui.github.io/sticigui-data/cities.json",
    "ccv": "https://sticigui.github.io/sticigui-data/ccv.json",
    "gmat": "https://sticigui.github.io/sticigui-data/gmat.json"
  },
  "variable": "Homeless per 1000",
  "lo": 5,
  "hi": 10
}
```

The histogram is on a density scale: the area of each bar is the fraction of the data in its bin, so the bars' areas
add up to 100%. The **Area from** and **to** sliders and boxes select a range; the area of the histogram over that
range, the fraction of the data in it, is given below the chart (bins the range cuts count in proportion). **Show
Normal Curve** superposes the normal curve with the data's mean and SD, and gives its area over the range too.
**Bins** sets the number of bins, which are equal and span the data. **List Data** lists the data below the widget,
and **Univariate Stats** gives each variable's mean, SD, quartiles and range.

## Restricting to part of the data

```{anywidget} ../../widgets/histogram/dist/widget.mjs
{
  "data": {
    "cities": "https://sticigui.github.io/sticigui-data/cities.json",
    "ccv": "https://sticigui.github.io/sticigui-data/ccv.json",
    "gmat": "https://sticigui.github.io/sticigui-data/gmat.json"
  },
  "variable": "Homeless per 1000",
  "restrict": true,
  "restrictions": [{"variable": "Unemployed per 1000", "use_min": true, "min": 7}]
}
```

With `restrict`, you can take "slices" through a multivariate data set: compare the distribution of a variable (in
blue) with its distribution among the cases whose value of another variable lies within limits (in green). **Restrict
to** chooses that variable; check **≥** or **≤** and type a limit. The restricted histogram is on a density scale
of its own, on the same bins, so the two can be compared even though the restricted data are fewer. Each variable
keeps its limits when you choose another; **Clear Restrictions** removes the current variable's.

## The binomial distribution and given histograms

Given `n` and `p`, the widget draws the binomial distribution, as the [binomial histogram](binhist.md) does. Given bin
`counts` and bin `ends`, it draws that histogram; the bins can differ in width.

```{anywidget} ../../widgets/histogram/dist/widget.mjs
{
  "counts": [1, 2, 3, 4, 5, 5, 5, 15, 26, 26, 8],
  "ends": [0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 25, 50],
  "lo": 11,
  "hi": 40
}
```

## Settings

Each setting can be given under its own name or under the name the original SticiGui used, so a textbook page's
`new Stici_HistHiLite('id', {...})` call can pass its parameters unchanged. Numbers and booleans may be given as
strings.

| Setting | Original name | Values | Default |
|---|---|---|---|
| `data` | `data` | a list of URLs of data files (as in the original), rows (objects, or a header row and rows of values), a list of numbers, a URL, or an object of named datasets | |
| `files` | | a list of URLs of data files | |
| `n`, `p` | `n`, `p` | draw the binomial distribution | |
| `counts`, `ends` | `counts`, `ends` | draw a histogram with these counts in bins with these ends (one more end than counts, increasing) | |
| `variable` | | the variable to plot first | the third field |
| `bins` | `bins` | the number of bins for data | 10 |
| `bin_control` | `changeNumBins` | let the reader change the number of bins | `true` |
| `lo`, `hi` | `hiLiteLo`, `hiLiteHi` | the range to highlight | none |
| `show_normal` | `showNormal` | show the normal curve | `false` |
| `normal_control` | `showNormalButton` | show the **Show Normal Curve** button | `true`, but `false` for given counts |
| `mu`, `sd` | `mu`, `sd` | the normal curve's mean and SD for given counts | the histogram's own |
| `list_data` | `listData` | show **List Data** | `true` |
| `show_univariate_stats` | `showUnivariateStats` | show **Univariate Stats** | `true` |
| `restrict` | `restrict` | offer a restriction on another variable | `false` |
| `restrictions` | | the restriction at first: a list whose first item is `{"variable", "use_min", "min", "use_max", "max"}` | none |
| `show_full`, `show_restricted` | | show the histogram of all the data, and of the restricted data | `true` |
| `binomial_controls` | `binomialBars` | show the n and p controls | `true` |
| `title` | | a heading above the widget | none |

The histogram comes from `n` and `p` if either is given, otherwise from `counts` and `ends`, otherwise from the data,
as in the original. For the binomial, the range moves between the bars' edges (from 2.5 to 5.5 selects 3, 4 and 5);
the number of bins, List Data and Univariate Stats apply only to data. Data files may be in the original's format
(`Java/Data/*.json`): a header row of field names, then a row of values for each case; a field whose name contains
`//` is a label, listed by List Data but not offered as a variable.

Where the original differs:

- The original ignored `hiLiteLo` and `hiLiteHi` for the binomial, though several textbook pages pass them (in the
  Monty Hall section, for one). Here they set the range.
- For given counts without `mu` and `sd`, the original fitted the normal curve to the outermost bin ends alone. Here it
  has the histogram's mean and SD.
- The percentiles in Univariate Stats are the textbook's: the pth percentile is the smallest value with at least p% of
  the data at or below it.
