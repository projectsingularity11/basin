# Barbara Bush Branch Library terrain

[Harris County Public Library](https://hcpl.net/locations/cc/) lists 6817 Cypresswood Drive. BASIN retains the approximate OpenStreetMap/Photon point (−95.5096256, 30.0123615). The center lies at the intersection of four cells on an even grid. A cell selected near it must be checked against the actual entrance or asset. No parcel or building outline is assumed.

## Reproduce the extracts

Download the two USGS public-domain 3DEP GeoTIFFs from [Houston B24](https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/TX_Houston_B24/TIFF/USGS_1M_15_x25y333_TX_Houston_B24.tif) and [Coastal Region A18](https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/TX_CoastalRegion_2018_A18/TIFF/USGS_1M_15_x25y333_TX_CoastalRegion_2018_A18.tif). Save as B24.tif and A18.tif. In a Python 3.12 environment with numpy, rasterio, pyproj and Pillow, run from the repository root

    python scripts/prepare-pilot.py B24.tif --previous A18.tif

The script verifies SHA-256 digests and a 1 m input grid in NAD83 UTM 15N (EPSG 26915). It rejects masked, missing and nonfinite source pixels, reprojects with area averaging to WGS84 UTM 15N (EPSG 32615), and saves row-major north-first cell means. Its retrieval field uses local file modification time, which varies on reproduction. The metadata and hash travel in the scenario. The grayscale hillshade uses finer resampling and affects light only. Terrain edits modify the computation, while the underlying survey texture stays fixed.

[Work unit 300804 metadata](https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/metadata/TX_Houston_B24/TX_Houston_1_B24/reports/vendor_provided_xml/TX_Houston_B24_WU300804_DEM.xml) describes acquisition February 17–March 29, 2024, hydro breaklines, NAVD88 GEOID18 and a target 10 cm RMSEz class. This describes a project deliverable with 0.5 m pixels. The distributed 3DEP tile used here is 1 m. The project's target is neither a local check nor a hydraulic error bound. No vertical transformation or survey adjustment was made.

| Width (m) | Model cell (m) | Mean absolute difference between editions (m) | Largest difference (m) |
|---:|---:|---:|---:|
|160|5|0.094|1.349|
|240|7.5|0.075|0.994|
|480|15|0.064|0.815|
|960|30|0.086|2.434|
|1920|60|0.070|1.224|
|3220|100.625|0.066|3.292|

[Raw comparison](elevation-differences.txt). These differences mix physical change, processing, sampling, water treatment and survey error. Neither raster is ground truth. The wide square extends 1,610 m from center to each side. Its corners extend beyond a one-mile circle. Changing width starts an independent experiment without exchanged flows. A stream channel leaving and reentering the square can invalidate this simplification.

## Other places

Earth uses a bounded USGS ImageServer request for U.S. points and Copernicus public COG windows where supported. Copernicus is a DSM including canopy and built surfaces. Its EGM2008 heights cannot be directly combined with NAVD88. Inspect the source details per request. Neither provider establishes historical conditions. MapLibre uses OpenFreeMap vector tiles. Building render heights are contextual and may be defaults. Cell corners are inverse projected from the same metric square as the computation. Map clicks are transformed back to that square. No tile feature is used to assign hydraulic roughness, infiltration or barriers.
