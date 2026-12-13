-- Put soup to-go lids directly under the matching containers.
update items set sort_order = case id
  when 'i186' then 166
  when 'i187' then 167
  when 'i188' then 168
  when 'i166' then 169
  when 'i167' then 170
  when 'i168' then 171
  when 'i169' then 172
  when 'i170' then 173
  when 'i171' then 174
  when 'i172' then 175
  when 'i173' then 176
  when 'i174' then 177
  when 'i175' then 178
  when 'i176' then 179
  when 'i177' then 180
  when 'i178' then 181
  when 'i179' then 182
  when 'i180' then 183
  when 'i181' then 184
  when 'i182' then 185
  when 'i183' then 186
  when 'i184' then 187
  when 'i185' then 188
  else sort_order
end
where id in (
  'i166', 'i167', 'i168', 'i169', 'i170', 'i171', 'i172', 'i173', 'i174', 'i175',
  'i176', 'i177', 'i178', 'i179', 'i180', 'i181', 'i182', 'i183', 'i184', 'i185',
  'i186', 'i187', 'i188'
);
