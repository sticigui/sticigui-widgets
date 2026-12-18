---
title: Normal Approximation
description: Compare a histogram of data with the normal curve
---

Many (but probably not most) histograms of data can be approximated by a Normal Curve if the data values are converted to Standard Units , in the sense that the area under the histogram over various regions is about the same as the area of the normal curve over the same regions. The following widget shows the histogram of 100 measurements of the acceleration of gravity at Pion Flat Observatory, in standard units, with the normal curve.

The sliders and boxes let you select different regions of the histogram; the area under the histogram and under the corresponding part of the normal curve are shown below it.

The data are 100 observations of g, the acceleration due to gravity, made at Pion Flat Observatory in 1989 (day 229, between 5:29:52pm and 5:48:08pm). The base g value is 9.792838 meters/s**2. They are deviations of the measurements from that reference value. The experimental apparatus is pretty slick: it uses a laser and an accurate time reference to determine the distance a mirrored corner of a cube falls in a vacuum chamber as a function of time. These measurements were made by Glen Sasagawa and Mark Zumberge.

Why take so many measurements?

```{anywidget} ../../widgets/norm-approx/dist/widget.mjs
{}
```

This is the [histogram widget](histogram.md) with the original SticiGui tool page's settings: the histogram's counts
and bin ends, the normal curve with mean 0 and SD 1, and the area from −2 to 2. Given data of its own (`data`,
`counts` and `ends`, or `n` and `p`), it shows that instead, with the normal curve, and it takes all of the histogram
widget's settings.
