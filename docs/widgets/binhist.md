---
title: Binomial Histogram
description: Interactive visualization of the binomial distribution
---

```{anywidget} ../../widgets/binhist/dist/widget.mjs
{
  "n": 5,
  "p": 0.5
}
```

The number of "successes" in n independent trials that each have the same probability p of success has the binomial distribution with parameters n and p .

For example, the number of heads in 10 tosses of a fair coin has a binomial distribution with parameters n =10 and p =50%.

The expected value of the binomial distribution is n×p (that's where the probability histogram would balance), and the standard error of the binomial distribution is ( n × p ×(1- p )) ½ .

Note that for a fixed value of n , the distribution is broadest (has the largest SE) when p = 50%.

You can use the scrollbars to select different parts of the histogram; the area of the selected region is given below the histogram.

The normal approximation to the binomial probability histogram is good when n is large and p is neither close to 0 nor close to 100%.

## Explanation of Controls

The "Show Normal Curve" button superposes the normal approximation to the binomial over the binomial histogram.

The "Area from" and "to" sliders and boxes select a range of possible numbers of successes, for which the widget calculates the probability, displayed after "Selected area." They move between the bars' edges, half-way between whole numbers: from 2.5 to 5.5 selects 3, 4 and 5 successes.

The n and p sliders and boxes change the number of trials and the probability of success in each trial. A value typed in a box takes effect when you press Enter or leave the box.

This is the [histogram widget](histogram.md) given `n` and `p`, which default here to 5 and 0.5, as on the original SticiGui tool page; it takes all of that widget's settings.
