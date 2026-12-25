# Convergence of Euler and fourth-order Runge-Kutta

The aim was to check numerically that my implementations of forward Euler and classical RK4 converge at the orders theory predicts, 1 and 4, and to see what happens when the step is made very small.

I solved y' = y cos t with y(0) = 1 up to t = 2, chosen because the exact answer is known, y = exp(sin t). I ran both methods with N = 4, 8, 16 and so on up to 65536 steps (h = 2/N) and recorded the absolute error at t = 2. Everything is in double precision. The code wrote the results to a CSV file.

Figure 1 shows error against step size. Fitting a straight line to log(error) against log(h) gives an observed order of 1.00 for Euler (using h of 0.125 and below) and 4.01 for RK4 (using 7 step sizes between h = 0.25 and 0.0039). Both agree well with theory.

At h = 0.0625 the Euler error is 4.7e-02 and the RK4 error is 1.6e-07. RK4 costs four evaluations per step against one, but it is still far cheaper for any reasonable accuracy.

Below a certain point RK4 stops improving. Its smallest error was 4.9e-15 at h = 1.2e-04, and for smaller steps the error is roughly flat or goes back up. This is rounding error building up over many steps, so I only used errors above 1e-12 for the slope. Euler never gets small enough to show this.

This is a single smooth, non-stiff problem, so it says nothing about stability. For a stiff equation both explicit methods would need tiny steps regardless of order. The fitted orders also depend a little on which points I include, since the largest steps are not yet in the asymptotic range.

Next time I would plot error against the number of function evaluations, which is a fairer comparison of cost, and repeat it in single precision to see the rounding floor move.
