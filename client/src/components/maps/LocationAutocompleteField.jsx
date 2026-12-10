import { useEffect, useState } from 'react';
import { Autocomplete, Box, Chip, CircularProgress, TextField, Typography } from '@mui/material';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import { mapsApi } from '../../services/api';

export const LocationAutocompleteField = ({
  label,
  value,
  coords,
  placeholder,
  error,
  helperText,
  onChangeAddress,
  onSelectLocation,
}) => {
  const [presetHubs, setPresetHubs] = useState([]);
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  // Preload preset Karnataka/Bengaluru & Indian hubs so dropdown works immediately on click/focus
  useEffect(() => {
    mapsApi
      .autocomplete('')
      .then((res) => {
        const list = res.data || [];
        setPresetHubs(list);
        setOptions(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const q = (value || '').trim();
    if (q.length < 2) {
      if (!q) {
        setOptions(presetHubs);
      } else {
        const lower = q.toLowerCase();
        setOptions(
          presetHubs.filter(
            (h) =>
              h.mainText?.toLowerCase().includes(lower) ||
              h.description?.toLowerCase().includes(lower)
          )
        );
      }
      return undefined;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await mapsApi.autocomplete(q);
        setOptions(res.data || []);
      } catch {
        setOptions(presetHubs);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [value, presetHubs]);

  const handleOptionSelect = async (_event, selected) => {
    if (!selected) return;
    if (typeof selected === 'string') {
      onChangeAddress(selected);
      return;
    }

    onChangeAddress(selected.description || selected.mainText || '');

    if (typeof selected.lat === 'number' && typeof selected.lng === 'number') {
      onSelectLocation({
        address: selected.description || selected.mainText,
        coords: { lat: selected.lat, lng: selected.lng },
      });
      return;
    }

    try {
      const res = await mapsApi.placeDetails(selected.placeId);
      const det = res.data;
      onSelectLocation({
        address: det.formattedAddress || selected.description,
        coords:
          det.lat !== null && det.lng !== null ? { lat: det.lat, lng: det.lng } : null,
      });
    } catch {
      // Keep typed address even if details call fails
    }
  };

  return (
    <Box>
      <Autocomplete
        freeSolo
        openOnFocus
        forcePopupIcon
        size="small"
        ListboxProps={{ style: { maxHeight: 320 } }}
        options={options}
        filterOptions={(x) => x}
        getOptionLabel={(opt) => (typeof opt === 'string' ? opt : opt.description || opt.mainText || '')}
        inputValue={value || ''}
        onInputChange={(_e, newInput, reason) => {
          if (reason === 'input' || reason === 'clear') {
            onChangeAddress(newInput);
          }
        }}
        onChange={handleOptionSelect}
        loading={loading}
        renderOption={(props, option) => {
          const { key, ...rest } = props;
          return (
            <Box
              component="li"
              key={option.placeId || key}
              {...rest}
              sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}
            >
              <Box sx={{ display: 'flex', gap: 1, minWidth: 0 }}>
                <LocationOnRoundedIcon fontSize="small" color="primary" sx={{ mt: 0.2, flexShrink: 0 }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={600} noWrap>
                    {option.mainText || option.description}
                  </Typography>
                  {option.secondaryText && (
                    <Typography variant="caption" color="text.secondary" display="block">
                      {option.secondaryText}
                    </Typography>
                  )}
                </Box>
              </Box>
              {option.source === 'hub_preset' && (
                <Chip
                  label="HUB"
                  size="small"
                  color="primary"
                  variant="outlined"
                  sx={{ height: 18, fontSize: '0.62rem', fontWeight: 700, flexShrink: 0 }}
                />
              )}
            </Box>
          );
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            label={label}
            placeholder={placeholder}
            error={Boolean(error)}
            helperText={helperText}
            InputProps={{
              ...params.InputProps,
              endAdornment: (
                <>
                  {loading ? <CircularProgress color="inherit" size={16} /> : null}
                  {params.InputProps.endAdornment}
                </>
              ),
            }}
          />
        )}
      />
      {coords?.lat && coords?.lng && (
        <Chip
          size="small"
          variant="outlined"
          color="info"
          label={`GPS: ${Number(coords.lat).toFixed(4)}, ${Number(coords.lng).toFixed(4)}`}
          sx={{ mt: 0.6, height: 20, fontSize: '0.68rem' }}
        />
      )}
    </Box>
  );
};
