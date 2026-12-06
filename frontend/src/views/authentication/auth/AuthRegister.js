import React, { useState } from 'react';
import {
  Box,
  Typography,
  Autocomplete,
  Select,
  MenuItem,
  Button,
  IconButton,
  InputAdornment,
  TextField,
} from '@mui/material';
import { Search as SearchIcon, Visibility, VisibilityOff } from '@mui/icons-material';
import { getCountries, getCountryCallingCode } from 'react-phone-number-input';
import countryNames from 'react-phone-number-input/locale/en.json';

import CustomTextField from '../../../components/forms/theme-elements/CustomTextField';
import { Stack } from '@mui/system';
import SelfieEnrollment from '../SelfieEnrollment';

const countryOptions = getCountries()
  .map((country) => ({
    country,
    name: countryNames[country] || country,
    callingCode: getCountryCallingCode(country),
  }))
  .sort((first, second) => first.name.localeCompare(second.name));

const AuthRegister = ({
  formik,
  title,
  subtitle,
  subtext,
  faceEnrollment,
  onEnrollmentChange,
  isSubmitting,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const {
    values,
    errors,
    touched,
    handleChange,
    handleSubmit,
  } = formik;
  const handleBlur = formik.handleBlur;

  return (
    <>
      {title ? (
        <Typography fontWeight="700" variant="h2" mb={1}>
          {title}
        </Typography>
      ) : null}

      {subtext}

      <Box component="form" onSubmit={handleSubmit}>
        <Stack mb={1}>
          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="name"
            mb="5px"
          >
            Name
          </Typography>
          <CustomTextField
            id="name"
            name="name"
            placeholder="Enter Your Name "
            variant="outlined"
            value={values.name}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.name && errors.name ? true : false}
            helperText={touched.name && errors.name ? errors.name : null}
            // onChange={onNameChange} // Call the callback function on change
            fullWidth
            required
            //   size="small"
          />

          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="phoneNumber"
            mb="5px"
            mt="10px"
          >
            Phone Number
          </Typography>
          <Box display="flex" gap={1}>
            <Autocomplete
              options={countryOptions}
              value={countryOptions.find(({ country }) => country === values.country) || null}
              getOptionLabel={({ name, callingCode }) => `${name} (+${callingCode})`}
              isOptionEqualToValue={(option, selected) => option.country === selected.country}
              filterOptions={(options, state) => {
                const query = state.inputValue.trim().toLowerCase();
                return options.filter(({ country, name, callingCode }) =>
                  `${name} ${country} +${callingCode}`.toLowerCase().includes(query),
                );
              }}
              onChange={(_, option) => formik.setFieldValue('country', option?.country || '')}
              onBlur={() => formik.setFieldTouched('country', true)}
              sx={{ width: { xs: 190, sm: 250 }, flexShrink: 0 }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  placeholder="Search country or code"
                  inputProps={{ ...params.inputProps, 'aria-label': 'Search country code' }}
                  InputProps={{
                    ...params.InputProps,
                    startAdornment: (
                      <>
                        <InputAdornment position="start">
                          <SearchIcon fontSize="small" />
                        </InputAdornment>
                        {params.InputProps.startAdornment}
                      </>
                    ),
                  }}
                />
              )}
              ListboxProps={{ style: { maxHeight: 320 } }}
            />
            <CustomTextField
              id="phoneNumber"
              name="phoneNumber"
              placeholder="Enter Your Phone Number"
              variant="outlined"
              value={values.phoneNumber}
              onChange={handleChange}
              onBlur={handleBlur}
              error={touched.phoneNumber && errors.phoneNumber ? true : false}
              helperText={touched.phoneNumber && errors.phoneNumber ? errors.phoneNumber : ''}
              fullWidth
              required
            />
          </Box>

          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="email"
            mb="5px"
            mt="10px"
          >
            Email Address
          </Typography>
          <CustomTextField
            id="email"
            name="email"
            variant="outlined"
            placeholder="Enter Your Email"
            value={values.email}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.email && errors.email ? true : false}
            helperText={touched.email && errors.email ? errors.email : null}
            required
            fullWidth
            // onChange={onEmailChange} // Call the callback function on change
            //   size="small"
          />

          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="password"
            mb="5px"
            mt="10px"
          >
            Password
          </Typography>
          <CustomTextField
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            variant="outlined"
            value={values.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.password && errors.password ? true : false}
            helperText={touched.password && errors.password ? errors.password : null}
            required
            fullWidth
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((visible) => !visible)}
                    edge="end"
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            // onChange={onPasswordChange} // Call the callback function on change
            //   size="small"
          />
          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="confirm_password"
            mb="5px"
            mt="10px"
          >
            Confirm Password
          </Typography>
          <CustomTextField
            id="confirm_password"
            name="confirm_password"
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="false"
            variant="outlined"
            value={values.confirm_password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.confirm_password && errors.confirm_password ? true : false}
            helperText={
              touched.confirm_password && errors.confirm_password ? errors.confirm_password : null
            }
            fullWidth
            required
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    edge="end"
                  >
                    {showConfirmPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            // onChange={onConfirmPasswordChange} // Call the callback function on change
            //   size="small"
          />
          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="role"
            mb="5px"
            mt="10px"
          >
            Role
          </Typography>
          <Select
            id="role"
            name="role"
            required
            displayEmpty
            value={values.role}
            onChange={handleChange}
            onBlur={handleBlur}
            error={!!(touched.role && errors.role)}
          >
            <MenuItem value="student">Student</MenuItem>
            <MenuItem value="teacher">Teacher</MenuItem>
          </Select>
          {values.role === 'student' && (
            <>
              <Typography
                variant="subtitle1"
                fontWeight={600}
                component="label"
                htmlFor="studentId"
                mb="5px"
                mt="10px"
              >
                Student ID
              </Typography>
              <CustomTextField
                id="studentId"
                name="studentId"
                variant="outlined"
                placeholder="Enter Your Student ID"
                value={values.studentId}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.studentId && errors.studentId ? true : false}
                helperText={touched.studentId && errors.studentId ? errors.studentId : null}
                required
                fullWidth
              />
              <Typography variant="caption" color="textSecondary">
                After registration, sign in, join a student section with its code, and wait for teacher approval.
              </Typography>
            </>
          )}
          {values.role === 'teacher' && (
            <>
              <Typography
                variant="subtitle1"
                fontWeight={600}
                component="label"
                htmlFor="teacherId"
                mb="5px"
                mt="10px"
              >
                Teacher ID
              </Typography>
              <CustomTextField
                id="teacherId"
                name="teacherId"
                variant="outlined"
                placeholder="Enter your Teacher ID"
                value={values.teacherId}
                onChange={handleChange}
                onBlur={handleBlur}
                error={Boolean(touched.teacherId && errors.teacherId)}
                helperText={touched.teacherId && errors.teacherId ? errors.teacherId : null}
                required
                fullWidth
              />
              <Typography variant="caption" color="textSecondary">
                Your account requires administrator approval. After approval, your university join code will arrive in Notifications.
              </Typography>
            </>
          )}
          <SelfieEnrollment value={faceEnrollment} onChange={onEnrollmentChange} />
        </Stack>
        <Button
          color="primary"
          variant="contained"
          size="large"
          fullWidth
          type="submit"
          disabled={isSubmitting}
          sx={{
            mt: 1,
            py: 1.4,
            borderRadius: 1,
            fontWeight: 700,
            boxShadow: '0 8px 18px rgba(48, 91, 186, 0.2)',
          }}
        >
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>
      </Box>
      {subtitle}
    </>
  );
};
export default AuthRegister;
