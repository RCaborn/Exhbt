# Can red and grey squirrels share a wood?

This is my second-year modelling project. I used the standard pair of competition equations, where x is grey squirrels and y is red, and asked if the model ever lets both survive.

The equations are dx/dt = x(3 − x − 2y) and dy/dt = y(2 − x − y). I chose the numbers so that greys grow faster and each species holds the other back. They aren't fitted to real counts.

Setting both rates to zero gives four resting points, at (0, 0), (3, 0), (0, 2) and (1, 1). The last one has both species in it, which looked promising. Its eigenvalues are −2.414 and 0.414, though, and one of each sign makes it a saddle. Almost any small push sends the wood away from it.

I then ran the model from 225 starting points on a grid. 92 finished with greys only and 132 with reds only. Just one, which began exactly on the resting point, kept both. Starting with 1.2 greys and 0.9 reds the greys win, and if you swap those two numbers the reds do. Figure 1 has the arrows and some of the paths.

So in this model it is the start that decides who wins, and a wood can't hold both for long.

I left out squirrelpox, which greys carry and reds die from. Adding it is what I'd do next, since it would probably shrink the red side of the picture a lot.
